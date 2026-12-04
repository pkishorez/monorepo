import { type Context, Effect, Layer, type Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { Runtime } from '@kestack/kabuki';
import { StdTableService } from '@kestack/std-toolkit/db';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { habitsTable } from '../../db/index.ts';
import { Habits } from '../index.ts';

type Table = Context.Context<StdTableService<'habits'>>;

const run = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const aTable = Effect.suspend(() =>
  Layer.build(Memory.bind(habitsTable).layer),
);

const unreadable = Layer.effect(
  StdTableService(habitsTable.logicalName),
  Effect.map(StdTableService(habitsTable.logicalName), (table) => {
    const gone = () => Effect.die(new Error('The disk is gone'));
    return {
      ...table,
      contract: {
        ...table.contract,
        getItem: gone,
        queryItems: gone,
        scanItems: gone,
      },
    };
  }),
).pipe(Layer.provide(Memory.bind(habitsTable).layer));

const tree = (table: Table, running = true) =>
  Runtime.scoped(Habits, {
    layer: Layer.succeedContext(table),
    running,
  });

const habitsOver = (table: Table) =>
  Effect.map(tree(table), (runtime) => runtime.root.operations);

describe('the Habits tree', () => {
  it('is Opening until it has read the table, and only then takes a change', () =>
    run(
      Effect.gen(function* () {
        const runtime = yield* tree(yield* aTable, false);
        expect(runtime.root._tag).toBe('Opening');
        expect(runtime.root.try({ _tag: 'Removed', id: 'any' })).toMatchObject({
          _tag: 'Unhandled',
          handledIn: ['Open'],
        });
        yield* Effect.promise(() => runtime.start());
        const asked = runtime.root.operations.list({ today: '2026-12-03' });
        expect(yield* asked).toEqual([]);
        expect(runtime.root._tag).toBe('Open');
      }),
    ));

  it('reads every habit and the days it was done from the table, when started again', () =>
    run(
      Effect.gen(function* () {
        const table = yield* aTable;
        const before = yield* Effect.scoped(
          Effect.gen(function* () {
            const habits = yield* habitsOver(table);
            const read = yield* habits.add({ name: 'Read' });
            yield* habits.mark({ id: read.id, day: '2026-12-02', done: true });
            yield* habits.mark({ id: read.id, day: '2026-12-03', done: true });
            yield* habits.mark({ id: read.id, day: '2026-12-02', done: false });
            const dropped = yield* habits.add({ name: 'Dropped' });
            yield* habits.mark({
              id: dropped.id,
              day: '2026-12-03',
              done: true,
            });
            yield* habits.remove({ id: dropped.id });
            return read;
          }),
        );
        const habits = yield* habitsOver(table);
        expect(yield* habits.list({ today: '2026-12-03' })).toEqual([
          { id: before.id, name: 'Read', streak: 1, days: ['2026-12-03'] },
        ]);
        const again = yield* habits.mark({
          id: before.id,
          day: '2026-12-02',
          done: true,
        });
        expect(again.days).toEqual(['2026-12-02', '2026-12-03']);
      }),
    ));

  it('lists each habit oldest first, with its streak and its last 30 days', () =>
    run(
      Effect.gen(function* () {
        const habits = yield* habitsOver(yield* aTable);
        const read = yield* habits.add({ name: 'Read' });
        yield* Effect.sleep('2 millis');
        const walk = yield* habits.add({ name: 'Walk' });
        for (const day of ['2026-10-01', '2026-12-01', '2026-12-02'])
          yield* habits.mark({ id: read.id, day, done: true });
        yield* habits.mark({ id: walk.id, day: '2026-12-03', done: true });
        expect(yield* habits.list({ today: '2026-12-03' })).toEqual([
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
    run(
      Effect.gen(function* () {
        const habits = yield* habitsOver(yield* aTable);
        const missing = yield* Effect.flip(
          habits.mark({ id: 'nope', day: '2026-12-03', done: true }),
        );
        expect(missing._tag).toBe('HabitNotFound');
        const read = yield* habits.add({ name: 'Read' });
        yield* habits.remove({ id: read.id });
        const renamed = yield* Effect.flip(
          habits.rename({ id: read.id, name: 'Again' }),
        );
        expect(renamed._tag).toBe('HabitNotFound');
        expect(yield* habits.list({ today: '2026-12-03' })).toEqual([]);
      }),
    ));

  it('is Failed when its table cannot be read, and says why to whoever asks', () =>
    run(
      Effect.gen(function* () {
        const runtime = yield* Runtime.scoped(Habits, { layer: unreadable });
        const asked = yield* Effect.exit(
          runtime.root.operations.list({ today: '2026-12-03' }),
        );
        expect(runtime.root._tag).toBe('Failed');
        expect(String(asked)).toContain('The habits could not be read');
      }),
    ));
});
