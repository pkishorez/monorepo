import { Clock, Effect, Stream } from 'effect';
import type { InstanceOf, OperationsOf } from '@kestack/kabuki/types';
import type { Entity } from '@kestack/std-toolkit/core';
import {
  BotPlugin,
  ChatBusy,
  type McpPick,
  type WebTools,
} from '../../../../contract/index.ts';
import { botTable } from '../../../db/index.ts';
import { type BotShape, mcpsOf, replyOf, sameMcps } from '../shared/index.ts';
import {
  chatOf,
  chatsAfter,
  everyAfter,
  messagesAfter,
  type Read,
  removeWhole,
  stored,
  unstick,
} from './table.ts';

export { freeLeftRunning, stored } from './table.ts';

const NEW_TITLE = 'New chat';

const AUTO_TITLE_MAX = 60;

type Bot = InstanceOf<typeof BotShape>;

type Answers = OperationsOf<typeof BotShape>;

type Asking = Parameters<NonNullable<Answers['send']>>[0];

type Asked<K extends keyof Answers> = Parameters<NonNullable<Answers[K]>>[1];

const isRead = (bot: Bot) => bot.state._tag !== 'Opening';

const botIn = (bot: Bot) =>
  bot.state._tag === 'Failed'
    ? Effect.die(new Error(`The chats could not be read: ${bot.state.why}`))
    : Effect.succeed(bot);

const opened = (self: Asking) => Effect.flatMap(self.until(isRead), botIn);

const once = <A, E, R>(self: Asking, effect: Effect.Effect<A, E, R>) =>
  Effect.andThen(opened(self), effect);

const following = <A, E, R>(self: Asking, stream: Stream.Stream<A, E, R>) =>
  Stream.unwrap(Effect.as(opened(self), stream));

export const titleOf = (text: string) => {
  const line = (text.split('\n', 1)[0] ?? '').trim();
  return line.length <= AUTO_TITLE_MAX
    ? line
    : `${line.slice(0, AUTO_TITLE_MAX - 1).trimEnd()}…`;
};

const wrote = (self: Asking) => self.send({ _tag: 'Wrote' });

const telling =
  (self: Asking) =>
  <A, E, R>(effect: Effect.Effect<A, E, R>) =>
    Effect.tap(effect, () => wrote(self));

const synced =
  <T>(self: Asking, read: Read<T>) =>
  (after: Entity<T> | null) =>
    Stream.unwrap(
      Effect.sync(() => {
        let cursor = after;
        const next = Effect.suspend(() =>
          Effect.map(stored(everyAfter(read, cursor)), (items) => {
            cursor = items.at(-1) ?? cursor;
            return items;
          }),
        );
        let first = true;
        return self.changes.pipe(
          Stream.map(({ model }) => model.writes),
          Stream.changes,
          Stream.mapEffect(() => next),
          Stream.filter((items) => {
            const kept = first || items.length > 0;
            first = false;
            return kept;
          }),
        );
      }),
    );

const stopReply = (self: Asking, chat: string) =>
  Effect.gen(function* () {
    const bot = yield* self.get;
    if (replyOf(bot, chat) === undefined) return false;
    yield* self.send({ _tag: 'Stopping', chat });
    yield* self.until((now) => replyOf(now, chat) === undefined);
    return true;
  });

type Change = Partial<{
  readonly title: string;
  readonly mcps: ReadonlyArray<McpPick>;
  readonly web: WebTools;
}>;

const changed = (self: Asking, chat: string, change: Change) =>
  once(
    self,
    stored(
      telling(self)(
        Effect.gen(function* () {
          yield* chatOf(chat);
          return yield* botTable.chats.getAndUpdate({ id: chat }, change);
        }),
      ),
    ),
  );

const claimed = (self: Asking, args: Asked<'send'>) =>
  Effect.gen(function* () {
    const chat = yield* chatOf(args.chat);
    const sent = yield* botTable.messages.get({
      chat: args.chat,
      id: args.id,
    });
    if (sent !== null) return { _tag: 'Sent' as const, sent };
    if (chat.value.state === 'running')
      return yield* new ChatBusy({ chat: args.chat });
    const answer = crypto.randomUUID();
    yield* self.send({
      _tag: 'Claimed',
      reply: {
        chat: args.chat,
        answer,
        prompt: args.text,
        mcps: chat.value.mcps,
        web: chat.value.web,
        phase: 'claimed',
      },
    });
    const now = yield* self.until(
      (bot) => replyOf(bot, args.chat) !== undefined,
    );
    if (replyOf(now, args.chat)?.answer !== answer)
      return yield* new ChatBusy({ chat: args.chat });
    return { _tag: 'Claimed' as const, answer, title: chat.value.title };
  });

const asked = (
  { chat, id, text }: Asked<'send'>,
  answer: string,
  title: string,
) =>
  Effect.gen(function* () {
    const earlier = yield* botTable.messages.query(
      'primary',
      { pk: { chat }, '>=': null },
      { limit: 1 },
    );
    const now = yield* Clock.currentTimeMillis;
    const user = yield* botTable.messages.insert({
      id,
      chat,
      role: 'user',
      parts: [{ _tag: 'Text', text }],
      state: 'done',
      createdAt: now,
    });
    yield* botTable.messages.insert({
      id: answer,
      chat,
      role: 'assistant',
      parts: [],
      state: 'streaming',
      createdAt: now + 1,
    });
    const titled = earlier.items.length === 0 && title === NEW_TITLE;
    yield* botTable.chats.getAndUpdate(
      { id: chat },
      {
        state: 'running',
        problem: null,
        lastActivity: now,
        ...(titled ? { title: titleOf(text) } : {}),
      },
    );
    return user;
  });

export const operations = {
  mcps: (self) =>
    self.changes.pipe(
      Stream.map(({ data }) => data.directory.value),
      Stream.changes,
      Stream.filter(
        (directory): directory is NonNullable<typeof directory> =>
          directory !== null,
      ),
      Stream.map((directory) => mcpsOf(directory, BotPlugin.name)),
      Stream.changesWith(sameMcps),
    ),
  chats: (self, { after }) => following(self, synced(self, chatsAfter)(after)),
  messages: (self, { chat, after }) =>
    following(self, synced(self, messagesAfter(chat))(after)),
  create: (self, { id, mcps, web }) =>
    once(
      self,
      stored(
        telling(self)(
          Effect.gen(function* () {
            const existing = yield* botTable.chats.get({ id });
            if (existing !== null && existing.meta._d !== true) return existing;
            const now = yield* Clock.currentTimeMillis;
            const fresh = {
              title: NEW_TITLE,
              mcps,
              web,
              state: 'idle' as const,
              problem: null,
              createdAt: now,
              lastActivity: now,
            };
            if (existing === null)
              return yield* botTable.chats.insert({ id, ...fresh });
            yield* botTable.chats.restore({ id });
            return yield* botTable.chats.getAndUpdate({ id }, fresh);
          }),
        ),
      ),
    ),
  rename: (self, { chat, title }) => changed(self, chat, { title }),
  setMcps: (self, { chat, mcps }) => changed(self, chat, { mcps }),
  setWeb: (self, { chat, web }) => changed(self, chat, { web }),
  delete: (self, { chat }) =>
    once(
      self,
      stored(
        Effect.gen(function* () {
          yield* chatOf(chat);
          yield* stopReply(self, chat);
          yield* telling(self)(removeWhole(chat));
        }),
      ),
    ),
  send: (self, args) =>
    once(
      self,
      stored(
        Effect.gen(function* () {
          const claim = yield* claimed(self, args);
          if (claim._tag === 'Sent') return claim.sent;
          const user = yield* asked(args, claim.answer, claim.title).pipe(
            Effect.onError(() =>
              self.send({
                _tag: 'Released',
                chat: args.chat,
                answer: claim.answer,
              }),
            ),
          );
          yield* wrote(self);
          yield* self.send({ _tag: 'Written', chat: args.chat });
          return user;
        }),
      ).pipe(Effect.uninterruptible),
    ),
  cancel: (self, { chat }) =>
    once(
      self,
      stored(
        Effect.gen(function* () {
          const found = yield* chatOf(chat);
          const stopped = yield* stopReply(self, chat);
          if (!stopped && found.value.state === 'running')
            yield* telling(self)(unstick(chat));
        }),
      ),
    ),
} satisfies Answers;
