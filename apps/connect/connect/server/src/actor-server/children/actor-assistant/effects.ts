import { Clock, Effect, Schedule, Stream } from 'effect';
import {
  firstSettings,
  momentLine,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { When } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { OperationsOf, SelfOf } from '@kestack/kabuki/types';
import { AssistantData } from '../../../services/assistant-data/contract/index.ts';
import type {
  AgentRecord,
  ChatRecord,
} from '../../../services/assistant-data/contract/index.ts';
import { keepKey } from '../../shared/index.ts';
import { goesOn, nextAfter, PASSED } from './children/actor-schedules/index.ts';
import type { Asked, AssistantShape, Chat } from './shape.ts';
import { findAsk, liveChats, newChat, seenChats } from './shared/index.ts';

type Self = SelfOf<typeof AssistantShape>;

const AGAIN_LATER = Schedule.spaced('5 seconds');

const OTHER_KIND = 'These settings are for another kind of agent.';

const GONE = 'This chat is not here any more.';

const refused = (why: string) => ({ _tag: 'Refused', why }) as const;

const refuse = (why: string) => Effect.fail(refused(why));

const UNKNOWN_AGENT = { kind: 'Claude', model: null, effort: null } as const;

const withSettings = (
  agents: ReadonlyArray<AgentRecord>,
  chat: ChatRecord,
): Chat => ({
  ...chat,
  settings:
    chat.settings ??
    firstSettings(
      agents.find(({ agentId }) => agentId === chat.agentId) ?? UNKNOWN_AGENT,
    ),
});

export const recover = (self: Self) =>
  Effect.gen(function* () {
    const data = yield* AssistantData;
    const [stored, agents, schedules] = yield* Effect.all([
      data.chats,
      data.agents,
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
          isScheduled(chat)
            ? data.forgetMessages(chat.chatId)
            : data.forgetChat(chat.chatId),
          ({ message }) => Effect.logWarning(message),
        ),
    );
    const chats = stored
      .filter((chat) => chat.removedAt === null || isScheduled(chat))
      .map((chat) => ({ before: chat, now: withSettings(agents, chat) }));
    yield* Effect.forEach(
      chats.filter(({ before }) => before.settings === null),
      ({ now }) =>
        Effect.catch(data.keepChat(now), ({ message }) =>
          Effect.logWarning(message),
        ),
    );
    yield* self.send({
      _tag: 'Recovered',
      chats: chats.map(({ now }) => now),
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
    return (
      agents.find(
        (agent) => agent.agentId === agentId && agent.removedAt === null,
      ) ?? (yield* refuse('The agent of this chat was removed.'))
    );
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
  start: (self, { chatId, agentId, settings, without, promptId, text }) =>
    Effect.gen(function* () {
      yield* said(text);
      yield* ready(self);
      const { kind } = yield* agentHere(agentId);
      if (kind !== settings._tag) return yield* refuse(OTHER_KIND);
      const at = yield* Clock.currentTimeMillis;
      yield* self.send({
        _tag: 'StartAsked',
        chat: newChat({
          chatId,
          agentId,
          settings,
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
  change: (self, { chatId, settings }) =>
    Effect.gen(function* () {
      const chat = yield* chatAt(self, chatId);
      if (chat.settings._tag !== settings._tag)
        return yield* refuse(OTHER_KIND);
      yield* self.send({ _tag: 'ChangeAsked', chatId, settings });
      yield* onceKept(self, chatId);
    }),
  use: (self, { chatId, app, isOn }) =>
    Effect.gen(function* () {
      yield* chatAt(self, chatId);
      yield* self.send({ _tag: 'UseAsked', chatId, app, isOn });
      yield* onceKept(self, chatId);
    }),
  without: (self, { chatId }) =>
    Effect.map(chatAt(self, chatId), ({ without }) => without),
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
  mayAdd: (self, { chatId, app, folder, isNew }) =>
    Effect.gen(function* () {
      yield* chatAt(self, chatId);
      const ask = yield* decided(self, {
        chatId,
        ask: {
          _tag: 'AddApp',
          askId: JSON.stringify(['add', folder]),
          app,
          folder,
          isNew,
        },
      });
      return ask !== null;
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
