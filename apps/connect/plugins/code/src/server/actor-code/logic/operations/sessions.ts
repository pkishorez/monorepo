import { Clock, Effect, Stream } from 'effect';
import type { OperationsOf } from '@kestack/kabuki/types';
import {
  type LiveBatch,
  PAGE,
  SessionNotFound,
} from '../../../../contract/index.ts';
import {
  chainOf,
  projected,
  records,
  sessions,
  targetOf,
} from '../../../db/index.ts';
import type { CodeShape } from '../shared/index.ts';
import { type Asking, following, synced, told } from './asking.ts';
import { activeOnly, isSettled } from './list.ts';

export const sessionOf = (session: string) =>
  Effect.flatMap(sessions.get(session), (entity) =>
    entity === null
      ? Effect.fail(new SessionNotFound({ session }))
      : Effect.succeed(entity),
  );

const changed = (self: Asking) => told(self, { _tag: 'SessionsChanged' });

const live = (self: Asking, session: string, after: string | null) =>
  Effect.map(sessionOf(session), ({ value }) => {
    let cursor = after;
    let target = targetOf(value);
    const next = Effect.gen(function* () {
      const found = yield* records.newer(session, cursor);
      cursor = found.at(-1)?.id ?? cursor;
      if (cursor === null) return null;
      const now = yield* sessions.get(session);
      if (now !== null) target = targetOf(now.value);
      return { messages: projected(target, found), newest: cursor };
    });
    return following(
      self,
      ({ model }) => model.written[session] ?? 0,
      next,
    ).pipe(
      Stream.filter(
        (batch): batch is LiveBatch =>
          batch !== null && batch.messages.length > 0,
      ),
    );
  });

export const sessionOperations = {
  sessions: (self, { after }) =>
    activeOnly(
      synced(self, sessions.after, ({ model }) => model.sessionsAt)(after),
      after,
    ),
  settledSessions: (_, { before }) =>
    sessions.newestFirst(before, isSettled, PAGE),
  session: (_, { session }) => sessionOf(session),
  messages: (_, { session, before }) =>
    Effect.gen(function* () {
      const { value } = yield* sessionOf(session);
      return yield* records.page(yield* chainOf(value), before);
    }),
  liveMessages: (self, { session, after }) =>
    Stream.unwrap(live(self, session, after)),
  wholeMessage: (_, { session, id }) =>
    Effect.gen(function* () {
      const { value } = yield* sessionOf(session);
      return yield* records.whole(yield* chainOf(value), id);
    }),
  settle: (self, { session }) =>
    Effect.gen(function* () {
      const entity = yield* sessionOf(session);
      if (entity.value.settledAt !== null) return entity;
      const now = yield* Clock.currentTimeMillis;
      return yield* sessions
        .update(session, { settledAt: now })
        .pipe(changed(self));
    }),
  unsettle: (self, { session }) =>
    Effect.gen(function* () {
      const entity = yield* sessionOf(session);
      if (entity.value.settledAt === null) return entity;
      return yield* sessions
        .update(session, { settledAt: null })
        .pipe(changed(self));
    }),
} satisfies OperationsOf<typeof CodeShape>;
