import { Clock, Effect, Schedule, Stream } from 'effect';
import type { OperationsOf, SelfOf } from '@kestack/kabuki/types';
import { AssistantData } from '../../../services/assistant-data/contract/index.ts';
import { keepKey } from '../../shared/index.ts';
import type { Asked, AssistantShape } from './shape.ts';
import { findAsk, liveChats, seenChats, titleFor } from './shared/index.ts';

type Self = SelfOf<typeof AssistantShape>;

const AGAIN_LATER = Schedule.spaced('5 seconds');

const GONE = 'This chat is not here any more.';

const refused = (why: string) => ({ _tag: 'Refused', why }) as const;

const refuse = (why: string) => Effect.fail(refused(why));

export const recover = (self: Self) =>
  Effect.gen(function* () {
    const data = yield* AssistantData;
    const stored = yield* data.chats.pipe(
      Effect.tapError(({ message }) => Effect.logWarning(message)),
      Effect.retry({ schedule: AGAIN_LATER }),
      Effect.orDie,
    );
    yield* Effect.forEach(
      stored.filter(({ removedAt }) => removedAt !== null),
      ({ chatId }) =>
        Effect.catch(data.forgetChat(chatId), ({ message }) =>
          Effect.logWarning(message),
        ),
    );
    yield* self.send({
      _tag: 'Recovered',
      chats: liveChats({ chats: stored }),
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

const allowed = (self: Self, ask: Asked) =>
  Effect.gen(function* () {
    const call = crypto.randomUUID();
    yield* self.send({ _tag: 'LeaveAsked', ask, call });
    const { model } = yield* self
      .until(({ model }) => findAsk(model, ask)?.answer !== null)
      .pipe(
        Effect.onInterrupt(() =>
          self.send({
            _tag: 'CallDropped',
            chatId: ask.chatId,
            askId: ask.askId,
            call,
          }),
        ),
      );
    return findAsk(model, ask)?.answer ?? false;
  });

const agentHere = (agentId: string) =>
  Effect.gen(function* () {
    const agents = yield* (yield* AssistantData).agents.pipe(
      Effect.mapError(({ message }) => refused(message)),
    );
    if (
      !agents.some(
        (agent) => agent.agentId === agentId && agent.removedAt === null,
      )
    )
      return yield* refuse('The agent of this chat was removed.');
  });

const said = (text: string) =>
  text.trim() === '' ? refuse('There is nothing to send.') : Effect.void;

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
  start: (self, { chatId, agentId, without, promptId, text }) =>
    Effect.gen(function* () {
      yield* said(text);
      yield* ready(self);
      yield* agentHere(agentId);
      const at = yield* Clock.currentTimeMillis;
      yield* self.send({
        _tag: 'StartAsked',
        chat: {
          chatId,
          list: 'all',
          title: titleFor(text),
          agentId,
          startedAt: at,
          saidAt: at,
          removedAt: null,
          prompts: [{ promptId, text, at }],
          begun: null,
          session: null,
          problem: null,
          without,
        },
      });
      yield* onceKept(self, chatId);
    }),
  send: (self, { chatId, promptId, text }) =>
    Effect.gen(function* () {
      yield* said(text);
      yield* agentHere((yield* chatAt(self, chatId)).agentId);
      yield* self.send({
        _tag: 'SendAsked',
        chatId,
        prompt: { promptId, text, at: yield* Clock.currentTimeMillis },
      });
      yield* onceKept(self, chatId);
    }),
  use: (self, { chatId, app, isOn }) =>
    Effect.gen(function* () {
      yield* chatAt(self, chatId);
      yield* self.send({ _tag: 'UseAsked', chatId, app, isOn });
      yield* onceKept(self, chatId);
    }),
  mayUse: (self, { chatId, app }) =>
    Effect.gen(function* () {
      const { without } = yield* chatAt(self, chatId);
      if (!without.includes(app)) return true;
      const isAllowed = yield* allowed(self, {
        askId: `use ${app}`,
        chatId,
        app,
        computer: null,
        question: null,
      });
      if (isAllowed) yield* onceKept(self, chatId);
      return isAllowed;
    }),
  mayDo: (self, { chatId, app, computer, question }) =>
    Effect.gen(function* () {
      yield* chatAt(self, chatId);
      return yield* allowed(self, {
        askId: JSON.stringify([app, computer, question]),
        chatId,
        app,
        computer,
        question,
      });
    }),
  decide: (self, { chatId, askId, isYes }) =>
    Effect.gen(function* () {
      yield* chatAt(self, chatId);
      yield* self.send({ _tag: 'Decided', chatId, askId, isYes });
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
      yield* chatAt(self, chatId);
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
