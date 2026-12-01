import { Clock, Effect, Stream } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import { PAGE, type Session, SessionNotFound } from '../../plugin.ts';
import type { Store, Target } from '../store/index.ts';
import { activeOnly, isSettled } from './list.ts';

const targetOf = ({ id, harness, native }: Session): Target => ({
  session: id,
  harness,
  native,
});

export const openSessions = (store: Store) => {
  const found = (session: string) =>
    Effect.flatMap(store.sessions.get(session), (entity) =>
      entity === null
        ? Effect.fail(new SessionNotFound({ session }))
        : Effect.succeed(entity),
    );

  return {
    list: (after: Entity<Session> | null) =>
      activeOnly(store.sessions.changes(after), after),
    settled: (before: Entity<Session> | null) =>
      store.sessions.newestFirst(before, isSettled, PAGE),
    one: found,
    messages: (session: string, before: string | null) =>
      Effect.flatMap(found(session), ({ value }) =>
        store.records.page(targetOf(value), before),
      ),
    live: (session: string, after: string | null) =>
      Stream.unwrap(
        Effect.map(found(session), ({ value }) =>
          store.records.follow(targetOf(value), after),
        ),
      ),
    settle: (session: string) =>
      Effect.gen(function* () {
        const entity = yield* found(session);
        if (entity.value.settledAt !== null) return entity;
        const now = yield* Clock.currentTimeMillis;
        return yield* store.sessions.update(session, { settledAt: now });
      }),
    unsettle: (session: string) =>
      Effect.gen(function* () {
        const entity = yield* found(session);
        if (entity.value.settledAt === null) return entity;
        return yield* store.sessions.update(session, { settledAt: null });
      }),
  };
};

export type Sessions = ReturnType<typeof openSessions>;
