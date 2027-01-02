import { Clock, Effect, Schedule, Stream } from 'effect';
import type { ChatFile } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { OperationsOf, SelfOf } from '@kestack/kabuki/types';
import { AssistantData } from '../../../services/assistant-data/contract/index.ts';
import { UploadFiles } from '../../../services/upload-files/contract/index.ts';
import { keepKey } from '../../shared/index.ts';
import type { Asked, AssistantShape } from './shape.ts';
import {
  findAsk,
  forgetFilesIn,
  isResting,
  liveChats,
  newChat,
  seenChats,
} from './shared/index.ts';

type Self = SelfOf<typeof AssistantShape>;

const AGAIN_LATER = Schedule.spaced('5 seconds');

const PATIENCE = '20 seconds';

const GONE = 'This chat is not here any more.';

const refused = (why: string) => ({ _tag: 'Refused', why }) as const;

const refuse = (why: string) => Effect.fail(refused(why));

export const recover = (self: Self) =>
  Effect.gen(function* () {
    const data = yield* AssistantData;
    const { forgetChat: forgetFiles } = yield* UploadFiles;
    const stored = yield* data.chats.pipe(
      Effect.tapError(({ message }) => Effect.logWarning(message)),
      Effect.retry({ schedule: AGAIN_LATER }),
      Effect.orDie,
    );
    yield* Effect.forEach(
      stored.filter(({ removedAt }) => removedAt !== null),
      (chat) =>
        Effect.catch(
          Effect.andThen(
            forgetFiles(chat.chatId),
            data.forgetChat(chat.chatId),
          ),
          ({ message }) => Effect.logWarning(message),
        ),
    );
    yield* self.send({
      _tag: 'Recovered',
      chats: stored.filter(({ removedAt }) => removedAt === null),
    });
  });

export const keep = (self: Self, key: string) =>
  Effect.gen(function* () {
    const { model } = yield* self.get;
    const chat = model.chats.find(({ chatId }) => {
      const keeping = model.keeping[chatId];
      return keeping !== undefined && keepKey(chatId, keeping) === key;
    });
    if (chat === undefined) return;
    const { chatId } = chat;
    const turn = model.keeping[chatId]?.turn ?? 0;
    yield* (yield* AssistantData).keepChat(chat).pipe(
      Effect.andThen(self.send({ _tag: 'Kept', chatId, turn })),
      Effect.catchTag('NotKept', ({ message }) =>
        self.send({ _tag: 'NotKept', chatId, turn, why: message }),
      ),
      Effect.catchCause((cause) =>
        self.send({ _tag: 'NotKept', chatId, turn, why: String(cause) }),
      ),
    );
  });

export const forgetLeftOvers = (self: Self) =>
  forgetFilesIn(Effect.map(self.get, ({ model }) => model.chats));

const ready = (self: Self) => self.until(({ state }) => state._tag === 'Ready');

const chatAt = (self: Self, chatId: string) =>
  Effect.gen(function* () {
    const { model } = yield* ready(self);
    return (
      liveChats(model).find((one) => one.chatId === chatId) ??
      (yield* refuse(GONE))
    );
  });

const onceSettled = (self: Self, chatId: string) =>
  self.until(({ model }) => model.keeping[chatId] === undefined);

const onceKept = (self: Self, chatId: string) =>
  Effect.gen(function* () {
    const { model } = yield* onceSettled(self, chatId);
    const why = model.refused[chatId];
    if (why !== undefined) return yield* refuse(why);
  });

const decided = (self: Self, asked: Asked) =>
  Effect.gen(function* () {
    const call = crypto.randomUUID();
    const which = { chatId: asked.chatId, askId: asked.ask.askId };
    yield* self.send({ _tag: 'LeaveAsked', asked, call });
    const { model } = yield* self
      .until(({ model }) => findAsk(model, which)?.answer !== null)
      .pipe(
        Effect.onInterrupt(() =>
          self.send({ _tag: 'CallDropped', ...which, call }),
        ),
      );
    return findAsk(model, which)?.answer === true;
  });

const agentHere = (agentId: string) =>
  Effect.gen(function* () {
    const agents = yield* (yield* AssistantData).agents.pipe(
      Effect.mapError(({ message }) => refused(message)),
    );
    return (
      agents.find(
        (agent) => agent.agentId === agentId && agent.removedAt === null,
      ) ?? (yield* refuse('The account of this chat was removed.'))
    );
  });

const said = (text: string, files: ReadonlyArray<ChatFile>) =>
  text.trim() === '' && files.length === 0
    ? refuse('There is nothing to send.')
    : Effect.void;

const filesMoved = (chatId: string, files: ReadonlyArray<ChatFile>) =>
  Effect.gen(function* () {
    if (files.length === 0) return;
    yield* (yield* UploadFiles)
      .moveToChat(chatId, files)
      .pipe(Effect.mapError(({ message }) => refused(message)));
  });

export const operations = {
  chats: (self) =>
    Stream.unwrap(Effect.map(self.changes, Stream.fromQueue)).pipe(
      Stream.filter(({ state }) => state._tag === 'Ready'),
      Stream.map(({ model }) => seenChats(model)),
      Stream.changesWith(
        (before, after) => JSON.stringify(before) === JSON.stringify(after),
      ),
      Stream.toQueue({ capacity: 'unbounded' }),
    ),
  start: (
    self,
    { chatId, agentId, settings, without, promptId, text, files },
  ) =>
    Effect.gen(function* () {
      yield* said(text, files);
      yield* ready(self);
      yield* agentHere(agentId);
      yield* filesMoved(chatId, files);
      const at = yield* Clock.currentTimeMillis;
      yield* self.send({
        _tag: 'StartAsked',
        chat: newChat({
          chatId,
          agentId,
          settings,
          without,
          prompt: { promptId, text, files, at },
        }),
      });
      yield* onceKept(self, chatId);
    }),
  send: (self, { chatId, promptId, text, files }) =>
    Effect.gen(function* () {
      yield* said(text, files);
      const { agentId } = yield* chatAt(self, chatId);
      const isRepeat = yield* (yield* AssistantData)
        .isSaid(chatId, promptId)
        .pipe(Effect.mapError(({ message }) => refused(message)));
      if (isRepeat) return;
      yield* agentHere(agentId);
      yield* filesMoved(chatId, files);
      yield* self.send({
        _tag: 'SendAsked',
        chatId,
        prompt: {
          promptId,
          text,
          files,
          at: yield* Clock.currentTimeMillis,
        },
      });
      yield* onceKept(self, chatId);
    }),
  change: (self, { chatId, settings }) =>
    Effect.gen(function* () {
      yield* chatAt(self, chatId);
      yield* self.send({ _tag: 'ChangeAsked', chatId, settings });
      yield* onceKept(self, chatId);
    }),
  useApps: (self, { chatId, without }) =>
    Effect.gen(function* () {
      yield* chatAt(self, chatId);
      yield* self.send({ _tag: 'UseAppsAsked', chatId, without });
      yield* onceKept(self, chatId);
    }),
  without: (self, { chatId }) =>
    Effect.map(chatAt(self, chatId), ({ without }) => without),
  ask: (self, asked) =>
    Effect.andThen(chatAt(self, asked.chatId), decided(self, asked)),
  decide: (self, { chatId, askId, isYes }) =>
    Effect.gen(function* () {
      yield* chatAt(self, chatId);
      yield* self.send({ _tag: 'Decided', chatId, askId, isYes });
    }),
  settled: (self, { chatId }) => Effect.asVoid(onceSettled(self, chatId)),
  rename: (self, { chatId, title }) =>
    Effect.gen(function* () {
      if (title.trim() === '') return yield* refuse('A chat needs a name.');
      yield* chatAt(self, chatId);
      yield* self.send({ _tag: 'RenameAsked', chatId, title: title.trim() });
      yield* onceKept(self, chatId);
    }),
  archive: (self, { chatId }) =>
    Effect.gen(function* () {
      const { archivedAt } = yield* chatAt(self, chatId);
      if (archivedAt !== null) return;
      yield* self.send({
        _tag: 'ArchiveAsked',
        chatId,
        at: yield* Clock.currentTimeMillis,
      });
      yield* onceKept(self, chatId);
      yield* self
        .until(({ model }) => {
          const chat = model.chats.find((one) => one.chatId === chatId);
          return isResting(chat) || chat?.archivedAt === null;
        })
        .pipe(Effect.timeout(PATIENCE), Effect.ignore);
    }),
  unarchive: (self, { chatId }) =>
    Effect.gen(function* () {
      yield* chatAt(self, chatId);
      yield* self.send({ _tag: 'UnarchiveAsked', chatId });
      yield* onceKept(self, chatId);
    }),
  remove: (self, { chatId }) =>
    Effect.gen(function* () {
      const { model } = yield* ready(self);
      if (!liveChats(model).some((chat) => chat.chatId === chatId)) return;
      yield* self.send({
        _tag: 'RemoveAsked',
        chatId,
        at: yield* Clock.currentTimeMillis,
      });
      yield* onceKept(self, chatId);
    }),
  restore: (self, { chatId }) =>
    Effect.gen(function* () {
      const { model } = yield* ready(self);
      if (!model.chats.some((chat) => chat.chatId === chatId))
        return yield* refuse(GONE);
      yield* self.send({ _tag: 'RestoreAsked', chatId });
      yield* onceKept(self, chatId);
    }),
} satisfies OperationsOf<typeof AssistantShape>;
