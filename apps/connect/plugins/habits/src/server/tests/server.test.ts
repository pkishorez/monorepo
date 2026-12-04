import { Effect, Exit, Fiber, Layer, type Scope, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import { describe, expect, it } from 'vitest';
import { inTab } from '@kestack/connect-plugin/tab';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { HabitsApi } from '../../contract/index.ts';
import server from '../index.ts';

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const habits = Effect.gen(function* () {
  const protocol = yield* inTab(server, {
    database: 'habits-test',
    table: (source) => Memory.bind(source).layer,
  });
  const context = yield* Layer.build(protocol);
  return yield* RpcClient.make(HabitsApi).pipe(Effect.provideContext(context));
});

describe('the habits Plugin Server', () => {
  it('adds, renames and removes a habit', () =>
    live(
      Effect.gen(function* () {
        const api = yield* habits;
        const made = yield* api.Add({ name: 'Read' });
        expect(made).toMatchObject({ name: 'Read', days: [] });
        const renamed = yield* api.Rename({
          id: made.id,
          name: 'Read 20 pages',
        });
        expect(renamed).toMatchObject({ id: made.id, name: 'Read 20 pages' });
        yield* api.Remove({ id: made.id });
        const gone = yield* Effect.flip(api.Remove({ id: made.id }));
        expect(gone._tag).toBe('HabitNotFound');
      }),
    ));

  it('marks and unmarks days, keeping them in order', () =>
    live(
      Effect.gen(function* () {
        const api = yield* habits;
        const { id } = yield* api.Add({ name: 'Walk' });
        yield* api.Mark({ id, day: '2027-01-01', done: true });
        yield* api.Mark({ id, day: '2026-12-31', done: true });
        const both = yield* api.Mark({ id, day: '2026-12-30', done: true });
        expect(both.days).toEqual(['2026-12-30', '2026-12-31', '2027-01-01']);
        const cleared = yield* api.Mark({ id, day: '2026-12-31', done: false });
        expect(cleared.days).toEqual(['2026-12-30', '2027-01-01']);
        const again = yield* api.Mark({ id, day: '2026-12-31', done: true });
        expect(again.days).toEqual(['2026-12-30', '2026-12-31', '2027-01-01']);
      }),
    ));

  it('changes nothing, and tells no one, when a day is marked as it already is', () =>
    live(
      Effect.gen(function* () {
        const api = yield* habits;
        const { id } = yield* api.Add({ name: 'Stretch' });
        yield* api.Mark({ id, day: '2026-12-03', done: true });
        const seen = yield* api
          .Watch()
          .pipe(Stream.take(2), Stream.runCollect, Effect.forkScoped);
        yield* Effect.sleep('10 millis');
        const twice = yield* api.Mark({ id, day: '2026-12-03', done: true });
        const never = yield* api.Mark({ id, day: '2026-12-02', done: false });
        expect(twice.days).toEqual(['2026-12-03']);
        expect(never.days).toEqual(['2026-12-03']);
        yield* api.Rename({ id, name: 'Stretch daily' });
        const lists = yield* Fiber.join(seen);
        expect(lists.map((list) => list[0]?.name)).toEqual([
          'Stretch',
          'Stretch daily',
        ]);
      }),
    ));

  it('removes the days done with the habit', () =>
    live(
      Effect.gen(function* () {
        const api = yield* habits;
        const kept = yield* api.Add({ name: 'Kept' });
        const dropped = yield* api.Add({ name: 'Dropped' });
        for (const day of ['2026-12-01', '2026-12-02', '2026-12-03']) {
          yield* api.Mark({ id: kept.id, day, done: true });
          yield* api.Mark({ id: dropped.id, day, done: true });
        }
        yield* api.Remove({ id: dropped.id });
        const [now] = yield* api
          .Watch()
          .pipe(Stream.take(1), Stream.runCollect);
        expect(now?.map(({ name, days }) => ({ name, days }))).toEqual([
          { name: 'Kept', days: ['2026-12-01', '2026-12-02', '2026-12-03'] },
        ]);
      }),
    ));

  it('tells of a habit that is not there', () =>
    live(
      Effect.gen(function* () {
        const api = yield* habits;
        for (const refused of [
          api.Rename({ id: 'nope', name: 'Anything' }),
          api.Mark({ id: 'nope', day: '2026-12-03', done: true }),
          api.Remove({ id: 'nope' }),
        ]) {
          const failure = yield* Effect.flip(refused);
          expect(failure).toMatchObject({ _tag: 'HabitNotFound', id: 'nope' });
        }
      }),
    ));

  it('takes only a day that is on the calendar, and a name with something in it', () =>
    live(
      Effect.gen(function* () {
        const api = yield* habits;
        const { id } = yield* api.Add({ name: 'Swim' });
        for (const day of ['2026-02-29', '2026-12-3', 'today'])
          expect(
            Exit.isFailure(
              yield* Effect.exit(api.Mark({ id, day, done: true })),
            ),
          ).toBe(true);
        expect(Exit.isFailure(yield* Effect.exit(api.Add({ name: '' })))).toBe(
          true,
        );
        expect(
          Exit.isFailure(yield* Effect.exit(api.Add({ name: 'x'.repeat(81) }))),
        ).toBe(true);
      }),
    ));

  it('tells every watcher of each change, oldest habit first', () =>
    live(
      Effect.gen(function* () {
        const api = yield* habits;
        const seen = yield* api
          .Watch()
          .pipe(Stream.take(6), Stream.runCollect, Effect.forkScoped);
        yield* Effect.sleep('10 millis');
        const first = yield* api.Add({ name: 'First' });
        yield* Effect.sleep('2 millis');
        const second = yield* api.Add({ name: 'Second' });
        yield* api.Mark({ id: second.id, day: '2026-12-03', done: true });
        yield* api.Mark({ id: second.id, day: '2026-12-03', done: false });
        yield* api.Remove({ id: first.id });
        const lists = yield* Fiber.join(seen);
        expect(
          lists.map((list) =>
            list.map(({ name, days }) => `${name} ${days.join(',')}`.trim()),
          ),
        ).toEqual([
          [],
          ['First'],
          ['First', 'Second'],
          ['First', 'Second 2026-12-03'],
          ['First', 'Second'],
          ['Second'],
        ]);
      }),
    ));
});
