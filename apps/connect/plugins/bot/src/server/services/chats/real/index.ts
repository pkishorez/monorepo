import {
  Cause,
  Clock,
  Effect,
  Exit,
  Fiber,
  FiberMap,
  Layer,
  Option,
  PubSub,
  Semaphore,
  Stream,
} from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import { DatabaseError, type QueryPage } from '@kestack/std-toolkit/db';
import {
  type Chat,
  ChatBusy,
  ChatNotFound,
  type ChatState,
  type McpPick,
  type Message,
  type MessageState,
  type Part,
  type WebTools,
} from '../../../../plugin.ts';
import { type BotTable as Table, botTable } from '../../../db/index.ts';
import {
  Agent,
  AgentFailed,
  type AgentService,
} from '../../agent/contract/index.ts';
import { Mcps, type McpsService } from '../../mcps/contract/index.ts';
import { Chats } from '../contract/index.ts';

export const NEW_TITLE = 'New chat';

const AUTO_TITLE_MAX = 60;

type Read<T> = Effect.Effect<QueryPage<Entity<T>>, DatabaseError, Table>;

export const titleOf = (text: string) => {
  const line = (text.split('\n', 1)[0] ?? '').trim();
  return line.length <= AUTO_TITLE_MAX
    ? line
    : `${line.slice(0, AUTO_TITLE_MAX - 1).trimEnd()}…`;
};

const everyAfter = <T>(
  read: (after: Entity<T> | null) => Read<T>,
  after: Entity<T> | null,
) =>
  Effect.gen(function* () {
    const found: Array<Entity<T>> = [];
    let cursor = after;
    while (true) {
      const { items, hasMore } = yield* read(cursor);
      found.push(...items);
      cursor = items.at(-1) ?? cursor;
      if (!hasMore || items.length === 0) return found;
    }
  });

const pageAfter = <T>(after: Entity<T> | null) =>
  after === null ? {} : { after };

const chatsAfter = (after: Entity<Chat> | null) =>
  botTable.chats.query('byUpdate', { pk: {}, '>=': null }, pageAfter(after));

const messagesAfter = (chat: string) => (after: Entity<Message> | null) =>
  botTable.messages.query(
    'byUpdate',
    { pk: { chat }, '>=': null },
    pageAfter(after),
  );

const isLive = <T>({ meta }: Entity<T>) => meta._d !== true;

const problemOf = (cause: Cause.Cause<unknown>) => {
  const error = Cause.squash(cause);
  if (error instanceof AgentFailed) return error.problem;
  return error instanceof Error ? error.message : String(error);
};

const chatOf = (id: string) =>
  Effect.flatMap(botTable.chats.get({ id }), (found) =>
    found === null || !isLive(found)
      ? Effect.fail(new ChatNotFound({ chat: id }))
      : Effect.succeed(found),
  );

const unstick = (chat: string) =>
  Effect.gen(function* () {
    const messages = yield* everyAfter(messagesAfter(chat), null);
    yield* Effect.forEach(
      messages.filter(
        (message) => isLive(message) && message.value.state === 'streaming',
      ),
      ({ value }) =>
        botTable.messages.getAndUpdate(
          { chat, id: value.id },
          { state: 'cancelled' },
        ),
    );
    yield* botTable.chats.getAndUpdate(
      { id: chat },
      { state: 'idle', problem: null },
    );
  });

const freeLeftRunning = Effect.gen(function* () {
  const chats = yield* everyAfter(chatsAfter, null);
  yield* Effect.forEach(
    chats.filter((chat) => isLive(chat) && chat.value.state === 'running'),
    ({ value }) => unstick(value.id),
  );
});

const removeWhole = (chat: string) =>
  Effect.gen(function* () {
    const messages = yield* everyAfter(messagesAfter(chat), null);
    yield* Effect.forEach(messages.filter(isLive), ({ value }) =>
      botTable.messages.delete({ chat, id: value.id }),
    );
    yield* botTable.chats.delete({ id: chat });
  });

export const openChats = (agent: AgentService, mcps: McpsService) =>
  Effect.gen(function* () {
    const table = yield* Effect.context<Table>();
    const changed = yield* PubSub.unbounded<void>();
    const runs = yield* FiberMap.make<string>();
    const lock = yield* Semaphore.make(1);
    const cancelling = new Set<string>();

    const over = <A, E>(
      effect: Effect.Effect<A, E | DatabaseError, Table>,
    ): Effect.Effect<A, Exclude<E, DatabaseError>> =>
      effect.pipe(
        Effect.provideContext(table),
        Effect.catchIf(
          (error): error is DatabaseError => error instanceof DatabaseError,
          Effect.die,
        ),
      ) as Effect.Effect<A, Exclude<E, DatabaseError>>;
    const told = <A, E>(effect: Effect.Effect<A, E | DatabaseError, Table>) =>
      Effect.tap(over(effect), () => PubSub.publish(changed, undefined));

    const synced =
      <T>(read: (after: Entity<T> | null) => Read<T>) =>
      (after: Entity<T> | null): Stream.Stream<ReadonlyArray<Entity<T>>> =>
        Stream.unwrap(
          Effect.map(PubSub.subscribe(changed), (subscription) => {
            let cursor = after;
            const next = Effect.suspend(() =>
              Effect.map(over(everyAfter(read, cursor)), (items) => {
                cursor = items.at(-1) ?? cursor;
                return items;
              }),
            );
            return Stream.concat(
              Stream.fromEffect(next),
              Stream.fromSubscription(subscription).pipe(
                Stream.mapEffect(() => next),
                Stream.filter((items) => items.length > 0),
              ),
            );
          }),
        );

    const reply = (chat: Chat, message: Message, prompt: string) => {
      const key = { chat: message.chat, id: message.id };
      let parts: ReadonlyArray<Part> = [];
      let ended = false;
      const finish = (
        state: MessageState,
        chatState: ChatState,
        problem: string | null,
      ) =>
        Effect.suspend(() => {
          ended = true;
          const stopped = cancelling.delete(chat.id) || state === 'cancelled';
          return told(
            Effect.gen(function* () {
              const now = yield* Clock.currentTimeMillis;
              yield* botTable.messages.getAndUpdate(key, {
                parts,
                state: stopped ? 'cancelled' : state,
              });
              yield* botTable.chats.getAndUpdate(
                { id: chat.id },
                stopped
                  ? { state: 'idle', problem: null, lastActivity: now }
                  : { state: chatState, problem, lastActivity: now },
              );
            }),
          );
        }).pipe(Effect.uninterruptible);
      return Effect.gen(function* () {
        const reach = yield* mcps.reach(chat.mcps);
        const exit = yield* agent
          .run({ chat: chat.id, prompt, web: chat.web, ...reach })
          .pipe(
            Stream.runForEach((next) => {
              parts = next;
              return told(botTable.messages.getAndUpdate(key, { parts }));
            }),
            Effect.exit,
          );
        if (Exit.isSuccess(exit)) return yield* finish('done', 'idle', null);
        if (Cause.hasInterruptsOnly(exit.cause))
          return yield* finish('cancelled', 'idle', null);
        return yield* finish('failed', 'failed', problemOf(exit.cause));
      }).pipe(
        Effect.onInterrupt(() =>
          ended
            ? Effect.void
            : Effect.asVoid(finish('cancelled', 'idle', null)),
        ),
      );
    };

    const stopRun = (chat: string) =>
      Effect.gen(function* () {
        const run = yield* FiberMap.get(runs, chat);
        if (Option.isNone(run)) return false;
        cancelling.add(chat);
        yield* agent.cancel(chat);
        yield* Fiber.interrupt(run.value);
        return true;
      });

    yield* told(freeLeftRunning);

    return Chats.of({
      chats: synced(chatsAfter),
      messages: (chat: string, after: Entity<Message> | null) =>
        synced(messagesAfter(chat))(after),
      create: (id: string, picks: ReadonlyArray<McpPick>, web: WebTools) =>
        told(
          Effect.gen(function* () {
            const existing = yield* botTable.chats.get({ id });
            if (existing !== null && isLive(existing)) return existing;
            const now = yield* Clock.currentTimeMillis;
            const fresh = {
              title: NEW_TITLE,
              mcps: picks,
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
      rename: (chat: string, title: string) =>
        told(
          Effect.gen(function* () {
            yield* chatOf(chat);
            return yield* botTable.chats.getAndUpdate({ id: chat }, { title });
          }),
        ),
      remove: (chat: string) =>
        lock.withPermits(1)(
          Effect.gen(function* () {
            yield* over(chatOf(chat));
            yield* stopRun(chat);
            yield* told(removeWhole(chat));
          }),
        ),
      send: (chatId: string, id: string, text: string) =>
        lock.withPermits(1)(
          told(
            Effect.gen(function* () {
              const chat = yield* chatOf(chatId);
              const sent = yield* botTable.messages.get({ chat: chatId, id });
              if (sent !== null) return sent;
              if (chat.value.state === 'running')
                return yield* new ChatBusy({ chat: chatId });
              const earlier = yield* botTable.messages.query(
                'primary',
                { pk: { chat: chatId }, '>=': null },
                { limit: 1 },
              );
              const now = yield* Clock.currentTimeMillis;
              const asked = yield* botTable.messages.insert({
                id,
                chat: chatId,
                role: 'user',
                parts: [{ _tag: 'Text', text }],
                state: 'done',
                createdAt: now,
              });
              const answer = yield* botTable.messages.insert({
                id: crypto.randomUUID(),
                chat: chatId,
                role: 'assistant',
                parts: [],
                state: 'streaming',
                createdAt: now + 1,
              });
              const titled =
                earlier.items.length === 0 && chat.value.title === NEW_TITLE;
              const running = yield* botTable.chats.getAndUpdate(
                { id: chatId },
                {
                  state: 'running',
                  problem: null,
                  lastActivity: now,
                  ...(titled ? { title: titleOf(text) } : {}),
                },
              );
              cancelling.delete(chatId);
              yield* FiberMap.run(
                runs,
                chatId,
                Effect.interruptible(reply(running.value, answer.value, text)),
              );
              return asked;
            }),
          ).pipe(Effect.uninterruptible),
        ),
      setMcps: (chat: string, picks: ReadonlyArray<McpPick>) =>
        told(
          Effect.gen(function* () {
            yield* chatOf(chat);
            return yield* botTable.chats.getAndUpdate(
              { id: chat },
              { mcps: picks },
            );
          }),
        ),
      setWeb: (chat: string, web: WebTools) =>
        told(
          Effect.gen(function* () {
            yield* chatOf(chat);
            return yield* botTable.chats.getAndUpdate({ id: chat }, { web });
          }),
        ),
      cancel: (chat: string) =>
        lock.withPermits(1)(
          Effect.gen(function* () {
            const found = yield* over(chatOf(chat));
            const stopped = yield* stopRun(chat);
            if (!stopped && found.value.state === 'running')
              yield* told(unstick(chat));
          }),
        ),
    });
  });

export const ChatsReal = Layer.effect(
  Chats,
  Effect.gen(function* () {
    return yield* openChats(yield* Agent, yield* Mcps);
  }),
);
