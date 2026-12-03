import { Effect, Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { habitsTable } from '../../../db/index.ts';
import { Habits, type HabitsService } from '../contract/index.ts';
import { HabitsReal } from '../real/index.ts';

const run = <A, E>(test: (habits: HabitsService) => Effect.Effect<A, E>) =>
  Effect.runPromise(
    Effect.flatMap(Habits, test).pipe(
      Effect.provide(
        HabitsReal.pipe(Layer.provide(Memory.bind(habitsTable).layer)),
      ),
      Effect.scoped,
    ),
  );

describe('Habits', () => {
  it('lists each habit oldest first, with its streak and its last 30 days', () =>
    run((habits) =>
      Effect.gen(function* () {
        const read = yield* habits.add('  Read  ');
        yield* Effect.sleep('2 millis');
        const walk = yield* habits.add('Walk');
        for (const day of ['2026-10-01', '2026-12-01', '2026-12-02'])
          yield* habits.mark(read.id, day, true);
        yield* habits.mark(walk.id, '2026-12-03', true);
        expect(yield* habits.listed('2026-12-03')).toEqual([
          {
            id: read.id,
            name: 'Read',
            streak: 2,
            days: ['2026-12-01', '2026-12-02'],
          },
          { id: walk.id, name: 'Walk', streak: 1, days: ['2026-12-03'] },
        ]);
      }),
    ));

  it('refuses a habit it does not have, or one removed', () =>
    run((habits) =>
      Effect.gen(function* () {
        const missing = yield* Effect.flip(
          habits.mark('nope', '2026-12-03', true),
        );
        expect(missing._tag).toBe('HabitNotFound');
        const read = yield* habits.add('Read');
        yield* habits.remove(read.id);
        expect((yield* Effect.flip(habits.rename(read.id, 'Again')))._tag).toBe(
          'HabitNotFound',
        );
        expect(yield* habits.list).toEqual([]);
      }),
    ));
});
