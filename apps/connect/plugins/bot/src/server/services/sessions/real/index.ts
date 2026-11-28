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
import {
  DatabaseError,
  type QueryPage,
  type StdTableService,
} from '@kestack/std-toolkit/db';
import { Memory } from '@kestack/std-toolkit/db/memory';
import {
  type Message,
  type MessageState,
  type Part,
  type Session,
  SessionBusy,
  SessionNotFound,
  type SessionState,
} from '../../../rpc/bot/contract/index.js';
import { Agent, AgentFailed } from '../../agent/contract/index.js';
import { Mcps } from '../../mcps/contract/index.js';
import { Sessions } from '../contract/index.js';
import { botTable, messageRecords, sessionRecords } from './table.js';

export { botTable } from './table.js';

export const NEW_TITLE = 'New chat';
const TITLE_MAX = 60;

type Table = StdTableService<'bot'>;
type Read<T> = Effect.Effect<QueryPage<Entity<T>>, DatabaseError, Table>;

export const titleOf = (text: string) => {
  const line = (text.split('\n', 1)[0] ?? '').trim();
  return line.length <= TITLE_MAX
    ? line
    : `${line.slice(0, TITLE_MAX - 1).trimEnd()}…`;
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

const problemOf = (cause: Cause.Cause<unknown>) => {
  const error = Cause.squash(cause);
  if (error instanceof AgentFailed) return error.problem;
  return error instanceof Error ? error.message : String(error);
};

const make = Effect.gen(function* () {
  const table = yield* Effect.context<Table>();
  const agent = yield* Agent;
  const mcps = yield* Mcps;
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
  const told = <A, E>(effect: Effect.Effect<A, E>) =>
    Effect.tap(effect, () => PubSub.publish(changed, undefined));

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

  const sessionOf = (id: string) =>
    Effect.flatMap(sessionRecords.get({ id }), (found) =>
      found === null
        ? Effect.fail(new SessionNotFound({ session: id }))
        : Effect.succeed(found),
    );

  const reply = (session: Session, message: Message, prompt: string) => {
    const key = { session: message.session, id: message.id };
    let parts: ReadonlyArray<Part> = [];
    let ended = false;
    const finish = (
      state: MessageState,
      sessionState: SessionState,
      problem: string | null,
    ) =>
      Effect.suspend(() => {
        ended = true;
        const stopped = cancelling.delete(session.id) || state === 'cancelled';
        return told(
          over(
            Effect.all([
              messageRecords.getAndUpdate(key, {
                parts,
                state: stopped ? 'cancelled' : state,
              }),
              sessionRecords.getAndUpdate(
                { id: session.id },
                stopped
                  ? { state: 'idle', problem: null }
                  : { state: sessionState, problem },
              ),
            ]),
          ),
        );
      }).pipe(Effect.uninterruptible);
    return Effect.gen(function* () {
      const reach = yield* mcps.reach(session.mcps);
      const exit = yield* agent
        .run({
          session: session.id,
          prompt,
          computer: mcps.computer,
          ...reach,
        })
        .pipe(
          Stream.runForEach((next) => {
            parts = next;
            return told(over(messageRecords.getAndUpdate(key, { parts })));
          }),
          Effect.exit,
        );
      if (Exit.isSuccess(exit)) return yield* finish('done', 'idle', null);
      if (Cause.hasInterruptsOnly(exit.cause))
        return yield* finish('cancelled', 'idle', null);
      return yield* finish('failed', 'failed', problemOf(exit.cause));
    }).pipe(
      Effect.onInterrupt(() =>
        ended ? Effect.void : Effect.asVoid(finish('cancelled', 'idle', null)),
      ),
    );
  };

  const unstick = (sessionId: string) =>
    Effect.gen(function* () {
      const messages = yield* everyAfter(
        (after: Entity<Message> | null) =>
          messageRecords.query(
            'byUpdate',
            { pk: { session: sessionId }, '>=': null },
            pageAfter(after),
          ),
        null,
      );
      yield* Effect.forEach(
        messages.filter(({ value }) => value.state === 'streaming'),
        ({ value }) =>
          messageRecords.getAndUpdate(
            { session: sessionId, id: value.id },
            { state: 'cancelled' },
          ),
      );
      yield* sessionRecords.getAndUpdate(
        { id: sessionId },
        { state: 'idle', problem: null },
      );
    });

  return Sessions.of({
    sessions: synced((after) =>
      sessionRecords.query(
        'byUpdate',
        { pk: {}, '>=': null },
        pageAfter(after),
      ),
    ),
    messages: (session, after) =>
      synced((cursor: Entity<Message> | null) =>
        messageRecords.query(
          'byUpdate',
          { pk: { session }, '>=': null },
          pageAfter(cursor),
        ),
      )(after),
    create: (id, picks) =>
      told(
        over(
          Effect.gen(function* () {
            const existing = yield* sessionRecords.get({ id });
            if (existing !== null) return existing;
            return yield* sessionRecords.insert({
              id,
              title: NEW_TITLE,
              mcps: picks,
              state: 'idle',
              problem: null,
              createdAt: yield* Clock.currentTimeMillis,
            });
          }),
        ),
      ),
    send: (sessionId, id, text) =>
      lock.withPermits(1)(
        told(
          over(
            Effect.gen(function* () {
              const session = yield* sessionOf(sessionId);
              const sent = yield* messageRecords.get({
                session: sessionId,
                id,
              });
              if (sent !== null) return sent;
              if (session.value.state === 'running')
                return yield* new SessionBusy({ session: sessionId });
              const earlier = yield* messageRecords.query(
                'primary',
                { pk: { session: sessionId }, '>=': null },
                { limit: 1 },
              );
              const now = yield* Clock.currentTimeMillis;
              const asked = yield* messageRecords.insert({
                id,
                session: sessionId,
                role: 'user',
                parts: [{ _tag: 'Text', text }],
                state: 'done',
                createdAt: now,
              });
              const answer = yield* messageRecords.insert({
                id: crypto.randomUUID(),
                session: sessionId,
                role: 'assistant',
                parts: [],
                state: 'streaming',
                createdAt: now + 1,
              });
              const running = yield* sessionRecords.getAndUpdate(
                { id: sessionId },
                {
                  state: 'running',
                  problem: null,
                  ...(earlier.items.length === 0
                    ? { title: titleOf(text) }
                    : {}),
                },
              );
              cancelling.delete(sessionId);
              yield* FiberMap.run(
                runs,
                sessionId,
                Effect.interruptible(reply(running.value, answer.value, text)),
              );
              return asked;
            }),
          ),
        ).pipe(Effect.uninterruptible),
      ),
    setMcps: (sessionId, picks) =>
      told(
        over(
          Effect.gen(function* () {
            yield* sessionOf(sessionId);
            return yield* sessionRecords.getAndUpdate(
              { id: sessionId },
              { mcps: picks },
            );
          }),
        ),
      ),
    cancel: (sessionId) =>
      Effect.gen(function* () {
        const running = yield* lock.withPermits(1)(
          Effect.gen(function* () {
            const session = yield* over(sessionOf(sessionId));
            const run = yield* FiberMap.get(runs, sessionId);
            if (Option.isSome(run)) cancelling.add(sessionId);
            else if (session.value.state === 'running')
              yield* told(over(unstick(sessionId)));
            return run;
          }),
        );
        if (Option.isNone(running)) return;
        yield* agent.cancel(sessionId);
        yield* Fiber.interrupt(running.value);
      }),
  });
});

export const sessionsOver = <E, R>(table: Layer.Layer<Table, E, R>) =>
  Layer.effect(Sessions, make).pipe(Layer.provide(table));

export const sessionsLive = sessionsOver(
  Layer.unwrap(Effect.sync(() => Memory.make(botTable).layer)),
);
