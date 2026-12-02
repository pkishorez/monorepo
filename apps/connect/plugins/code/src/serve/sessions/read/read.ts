import { Clock, Effect, Stream } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import { PAGE, type Session, SessionNotFound } from '../../../plugin.ts';
import type { Store } from '../../store/index.ts';
import { chainOf, targetOf } from './chain.ts';
import { activeOnly, isSettled } from './list.ts';

export const openReading = (store: Store) => {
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
      Effect.gen(function* () {
        const { value } = yield* found(session);
        const chain = yield* chainOf(store, value);
        return yield* store.records.page(chain, before);
      }),
    whole: (session: string, id: string) =>
      Effect.gen(function* () {
        const { value } = yield* found(session);
        const chain = yield* chainOf(store, value);
        return yield* store.records.whole(chain, id);
      }),
    live: (session: string, after: string | null) =>
      Stream.unwrap(
        Effect.map(found(session), ({ value }) => {
          let target = targetOf(value);
          const targetNow = Effect.map(store.sessions.get(session), (now) => {
            if (now !== null) target = targetOf(now.value);
            return target;
          });
          return store.records.follow(session, targetNow, after);
        }),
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

export type Reading = ReturnType<typeof openReading>;
