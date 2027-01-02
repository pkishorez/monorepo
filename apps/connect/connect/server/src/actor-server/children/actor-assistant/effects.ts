import { Clock, Effect, Schedule, Stream } from 'effect';
import type { ChatFile } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { OperationsOf, SelfOf } from '@kestack/kabuki/types';
import { AssistantData } from '../../../services/assistant-data/contract/index.ts';
import type { ChatRecord } from '../../../services/assistant-data/contract/index.ts';
import { UploadFiles } from '../../../services/upload-files/contract/index.ts';
import { keepKey } from '../../shared/index.ts';
import { goesOn, timeAhead } from './children/actor-schedules/index.ts';
import type { Asked, AssistantShape } from './shape.ts';
import { findAsk, liveChats, newChat, seenChats } from './shared/index.ts';

type Self = SelfOf<typeof AssistantShape>;

const ONCE_AN_HOUR = '1 hour';

const AGAIN_LATER = Schedule.spaced('5 seconds');

const GONE = 'This chat is not here any more.';

const refused = (why: string) => ({ _tag: 'Refused', why }) as const;

const refuse = (why: string) => Effect.fail(refused(why));

export const recover = (self: Self) =>
  Effect.gen(function* () {
    const data = yield* AssistantData;
    const { forgetChat: forgetFiles } = yield* UploadFiles;
    const [stored, schedules] = yield* Effect.all([
      data.chats,
      data.schedules,
    ]).pipe(
      Effect.tapError(({ message }) => Effect.logWarning(message)),
      Effect.retry({ schedule: AGAIN_LATER }),
      Effect.orDie,
    );
    const isScheduled = ({ chatId }: ChatRecord) =>
      schedules.some((one) => one.chatId === chatId && goesOn(one));
    yield* Effect.forEach(
      stored.filter(({ removedAt }) => removedAt !== null),
      (chat) =>
        Effect.catch(
          Effect.andThen(
            forgetFiles(chat.chatId),
            isScheduled(chat)
              ? data.forgetMessages(chat.chatId)
              : data.forgetChat(chat.chatId),
          ),
          ({ message }) => Effect.logWarning(message),
        ),
    );
    yield* self.send({
      _tag: 'Recovered',
      chats: stored.filter(
        (chat) => chat.removedAt === null || isScheduled(chat),
      ),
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
  Effect.gen(function* () {
    const files = yield* UploadFiles;
    while (true) {
      const { chats } = (yield* self.get).model;
      yield* Effect.catch(
        files.forgetLeftOvers(chats.map(({ chatId }) => chatId)),
        ({ message }) => Effect.logWarning(message),
      );
      yield* Effect.sleep(ONCE_AN_HOUR);
    }
  });

const ready = (self: Self) => self.until(({ state }) => state._tag === 'Ready');

const chatAt = (self: Self, chatId: string) =>
  Effect.gen(function* () {
    const { model } = yield* ready(self);
    return (
      liveChats(model).find((one) => one.chatId === chatId) ??
      (yield* refuse(GONE))
    );
  });

const onceKept = (self: Self, chatId: string) =>
  Effect.gen(function* () {
    const { model } = yield* self.until(
      ({ model }) => model.keeping[chatId] === undefined,
    );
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
    const found = findAsk(model, which);
    return found?.answer === true ? found.ask : null;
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
          prompt: { promptId, text, files, at, due: null },
        }),
      });
      yield* onceKept(self, chatId);
    }),
  send: (self, { chatId, promptId, text, files }) =>
    Effect.gen(function* () {
      yield* said(text, files);
      yield* agentHere((yield* chatAt(self, chatId)).agentId);
      yield* filesMoved(chatId, files);
      yield* self.send({
        _tag: 'SendAsked',
        chatId,
        prompt: {
          promptId,
          text,
          files,
          at: yield* Clock.currentTimeMillis,
          due: null,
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
  decide: (self, { chatId, askId, isYes, when }) =>
    Effect.gen(function* () {
      yield* chatAt(self, chatId);
      const ask = findAsk((yield* self.get).model, { chatId, askId })?.ask;
      if (isYes && ask?._tag === 'Schedule') yield* timeAhead(when ?? ask.when);
      yield* self.send({ _tag: 'Decided', chatId, askId, isYes, when });
      yield* onceKept(self, chatId);
    }),
  settled: (self, { chatId }) => onceKept(self, chatId),
  rename: (self, { chatId, title }) =>
    Effect.gen(function* () {
      if (title.trim() === '') return yield* refuse('A chat needs a name.');
      yield* chatAt(self, chatId);
      yield* self.send({ _tag: 'RenameAsked', chatId, title: title.trim() });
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
