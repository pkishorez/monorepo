import { Stream } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import type { Session } from '../../../../contract/index.ts';

export const isActive = (session: Session) => session.settledAt === null;

export const isSettled = (session: Session) => session.settledAt !== null;

export const activeOnly = <R>(
  changes: Stream.Stream<ReadonlyArray<Entity<Session>>, never, R>,
  after: Entity<Session> | null,
): Stream.Stream<ReadonlyArray<Entity<Session>>, never, R> =>
  Stream.suspend(() => {
    let fresh = after === null;
    return changes.pipe(
      Stream.map((batch) => {
        const kept = fresh
          ? batch.filter(({ value }) => isActive(value))
          : batch;
        fresh = false;
        return kept;
      }),
    );
  });
