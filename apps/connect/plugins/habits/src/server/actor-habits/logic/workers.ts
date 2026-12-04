import { Cause, Effect } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import type { WorkersOf } from '@kestack/kabuki/types';
import type { Habit } from '../../../contract/index.ts';
import { habitsTable } from '../../db/index.ts';
import { SHELF } from './shared/index.ts';
import type { HabitsShape } from './shared/index.ts';

interface Page<A> {
  readonly items: ReadonlyArray<A>;
  readonly hasMore: boolean;
}

const isLive = ({ meta }: Entity<unknown>) => meta._d !== true;

const everyPage = <A extends Entity<unknown>, E, R>(
  page: (after: A | undefined) => Effect.Effect<Page<A>, E, R>,
) =>
  Effect.gen(function* () {
    const found: Array<A> = [];
    let after: A | undefined;
    while (true) {
      const { items, hasMore } = yield* page(after);
      found.push(...items);
      after = items.at(-1);
      if (!hasMore || after === undefined) break;
    }
    return found.filter(isLive);
  });

const daysOf = (habit: string) =>
  Effect.map(
    everyPage(
      (
        after:
          | Entity<{ readonly habit: string; readonly day: string }>
          | undefined,
      ) =>
        habitsTable.checks.query(
          'primary',
          { pk: { habit }, '>=': null },
          after === undefined ? {} : { after },
        ),
    ),
    (checks) => checks.map(({ value }) => value.day).sort(),
  );

const everyHabit = Effect.gen(function* () {
  const stored = yield* everyPage(
    (
      after:
        | Entity<{
            readonly id: string;
            readonly shelf: string;
            readonly name: string;
            readonly createdAt: number;
          }>
        | undefined,
    ) =>
      habitsTable.habits.query(
        'primary',
        { pk: { shelf: SHELF }, '>=': null },
        after === undefined ? {} : { after },
      ),
  );
  return yield* Effect.forEach(stored, ({ value }) =>
    Effect.map(daysOf(value.id), (days): Habit => ({
      id: value.id,
      name: value.name,
      createdAt: value.createdAt,
      days,
    })),
  );
});

export const readWhileOpening: WorkersOf<typeof HabitsShape, 'Opening'> = {
  read: {
    run: (self) =>
      Effect.flatMap(everyHabit, (habits) =>
        self.send({ _tag: 'Opened', habits }),
      ).pipe(
        Effect.catchCause((cause) =>
          Cause.hasInterruptsOnly(cause)
            ? Effect.void
            : self.send({ _tag: 'OpenFailed', why: Cause.pretty(cause) }),
        ),
      ),
  },
};
