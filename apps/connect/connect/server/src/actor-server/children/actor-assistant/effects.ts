import { Clock, Effect, Schedule, Stream } from 'effect';
import { momentLine } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { When } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { OperationsOf, SelfOf } from '@kestack/kabuki/types';
import { AssistantData } from '../../../services/assistant-data/contract/index.ts';
import { keepKey } from '../../shared/index.ts';
import { goesOn, nextAfter, PASSED } from './children/actor-schedules/index.ts';
import type { Asked, AssistantShape, Chat } from './shape.ts';
import { findAsk, liveChats, newChat, seenChats } from './shared/index.ts';

type Self = SelfOf<typeof AssistantShape>;

const AGAIN_LATER = Schedule.spaced('5 seconds');

const GONE = 'This chat is not here any more.';

const refused = (why: string) => ({ _tag: 'Refused', why }) as const;

const refuse = (why: string) => Effect.fail(refused(why));

export const recover = (self: Self) =>
  Effect.gen(function* () {
    const data = yield* AssistantData;
    const [stored, schedules] = yield* Effect.all([
      data.chats,
      data.schedules,
    ]).pipe(
      Effect.tapError(({ message }) => Effect.logWarning(message)),
      Effect.retry({ schedule: AGAIN_LATER }),
      Effect.orDie,
    );
    const isScheduled = ({ chatId }: Chat) =>
      schedules.some((one) => one.chatId === chatId && goesOn(one));
    yield* Effect.forEach(
      stored.filter(({ removedAt }) => removedAt !== null),
      (chat) =>
        Effect.catch(
          isScheduled(chat)
            ? data.forgetMessages(chat.chatId)
            : data.forgetChat(chat.chatId),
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

const timeAhead = (when: When) =>
  Effect.gen(function* () {
    const at = nextAfter(when, yield* Clock.currentTimeMillis);
    return at ?? (yield* refuse(PASSED));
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
        chat: newChat({
          chatId,
          agentId,
          without,
          prompt: { promptId, text, at, due: null },
        }),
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
        prompt: {
          promptId,
          text,
          at: yield* Clock.currentTimeMillis,
          due: null,
        },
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
      const isAllowed =
        (yield* decided(self, {
          chatId,
          ask: { _tag: 'Use', askId: `use ${app}`, app },
        })) !== null;
      if (isAllowed) yield* onceKept(self, chatId);
      return isAllowed;
    }),
  mayDo: (self, { chatId, app, computer, question }) =>
    Effect.gen(function* () {
      yield* chatAt(self, chatId);
      const ask = yield* decided(self, {
        chatId,
        ask: {
          _tag: 'Delete',
          askId: JSON.stringify([app, computer, question]),
          app,
          computer,
          question,
        },
      });
      return ask !== null;
    }),
  mayPlan: (self, { chatId, what, when }) =>
    Effect.gen(function* () {
      yield* chatAt(self, chatId);
      const next = yield* timeAhead(when);
      const ask = yield* decided(self, {
        chatId,
        ask: {
          _tag: 'Schedule',
          askId: JSON.stringify([what, when]),
          what,
          when,
          first: momentLine(new Date(next)),
        },
      });
      return ask?._tag === 'Schedule' ? ask.when : null;
    }),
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
