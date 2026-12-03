import { Stream } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import type { Session } from '../../../../../plugin.ts';

export const isActive = (session: Session) => session.settledAt === null;

export const isSettled = (session: Session) => session.settledAt !== null;

export const activeOnly = (
  changes: Stream.Stream<ReadonlyArray<Entity<Session>>>,
  after: Entity<Session> | null,
): Stream.Stream<ReadonlyArray<Entity<Session>>> =>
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
