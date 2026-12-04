import { Effect, Layer, Semaphore } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import {
  type CodeTable,
  forkPoint,
  records,
  sessions,
} from '../../../../db/index.ts';
import type { CodeShape } from '../../../logic/shared/index.ts';
import { Store } from '../contract/index.ts';

export const storeOver = (self: SelfOf<typeof CodeShape>) =>
  Layer.effect(
    Store,
    Effect.gen(function* () {
      const table = Effect.provideContext(yield* Effect.context<CodeTable>());
      const locks = new Map<string, Semaphore.Semaphore>();
      const seen = new WeakSet<object>();
      return Store.of({
        session: (id) =>
          Effect.map(sessions.get(id), (found) =>
            found === null ? null : found.value,
          ).pipe(table),
        forkPoint: (session, record) => forkPoint(session, record).pipe(table),
        append: (session, writer, record) =>
          records.append(session, writer, record).pipe(
            table,
            Effect.tap(() => self.send({ _tag: 'Wrote', session })),
          ),
        update: (session, patch) =>
          sessions
            .update(session, patch)
            .pipe(
              table,
              Effect.andThen(self.send({ _tag: 'SessionsChanged' })),
            ),
        inTurn: (session) => (effect) => {
          const lock = locks.get(session) ?? Semaphore.makeUnsafe(1);
          locks.set(session, lock);
          return lock.withPermits(1)(effect);
        },
        isNew: (record) => {
          if (seen.has(record)) return false;
          seen.add(record);
          return true;
        },
      });
    }),
  );
