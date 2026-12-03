import { Clock, Effect, PubSub, Stream } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import { DatabaseError, type StdTableService } from '@kestack/std-toolkit/db';
import { type Habit, HabitNotFound } from '../plugin.ts';
import { habitsTable, SHELF } from './table.ts';

export { habitsTable } from './table.ts';

type Table = StdTableService<'habits'>;

interface Page<A> {
  readonly items: ReadonlyArray<A>;
  readonly hasMore: boolean;
}

type Stored = Entity<{
  readonly id: string;
  readonly shelf: string;
  readonly name: string;
  readonly createdAt: number;
}>;

type Check = Entity<{ readonly habit: string; readonly day: string }>;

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

const checksOf = (habit: string) =>
  everyPage((after: Check | undefined) =>
    habitsTable.checks.query(
      'primary',
      { pk: { habit }, '>=': null },
      after === undefined ? {} : { after },
    ),
  );

const daysOf = (habit: string) =>
  Effect.map(checksOf(habit), (checks) =>
    checks.map(({ value }) => value.day).sort(),
  );

const habitOf = ({ value }: Stored) =>
  Effect.map(daysOf(value.id), (days): Habit => ({
    id: value.id,
    name: value.name,
    createdAt: value.createdAt,
    days,
  }));

export const inOrder = (habits: ReadonlyArray<Habit>): ReadonlyArray<Habit> =>
  [...habits].sort(
    (a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id),
  );

const everyHabit = Effect.gen(function* () {
  const found = yield* everyPage((after: Stored | undefined) =>
    habitsTable.habits.query(
      'primary',
      { pk: { shelf: SHELF }, '>=': null },
      after === undefined ? {} : { after },
    ),
  );
  return inOrder(yield* Effect.forEach(found, habitOf));
});

const live = (id: string) =>
  Effect.flatMap(habitsTable.habits.get({ shelf: SHELF, id }), (found) =>
    found === null || !isLive(found)
      ? Effect.fail(new HabitNotFound({ id }))
      : Effect.succeed(found),
  );

const marked = (id: string, day: string, done: boolean) =>
  Effect.gen(function* () {
    const check = yield* habitsTable.checks.get({ habit: id, day });
    const wasDone = check !== null && isLive(check);
    if (wasDone === done) return false;
    if (!done) yield* habitsTable.checks.delete({ habit: id, day });
    else if (check === null)
      yield* habitsTable.checks.insert({ habit: id, day });
    else yield* habitsTable.checks.restore({ habit: id, day });
    return true;
  });

export const openHabits = Effect.gen(function* () {
  const table = yield* Effect.context<Table>();
  const changed = yield* PubSub.unbounded<void>();
  const over = <A, E>(
    effect: Effect.Effect<A, E | DatabaseError, Table>,
  ): Effect.Effect<A, Exclude<E, DatabaseError>> =>
    effect.pipe(
      Effect.provideContext(table),
      Effect.catchIf(
        (error): error is DatabaseError => error instanceof DatabaseError,
        Effect.die,
      ),
    ) as Effect.Effect<A, Exclude<E, DatabaseError>>;
  const tell = PubSub.publish(changed, undefined);
  const told = <A, E>(effect: Effect.Effect<A, E | DatabaseError, Table>) =>
    Effect.tap(over(effect), () => tell);
  const list = over(everyHabit);
  return {
    list,
    add: (name: string) =>
      told(
        Effect.gen(function* () {
          const at = yield* Clock.currentTimeMillis;
          return yield* habitOf(
            yield* habitsTable.habits.insert({
              id: crypto.randomUUID(),
              shelf: SHELF,
              name: name.trim(),
              createdAt: at,
            }),
          );
        }),
      ),
    rename: (id: string, name: string) =>
      told(
        Effect.gen(function* () {
          yield* live(id);
          return yield* habitOf(
            yield* habitsTable.habits.getAndUpdate(
              { shelf: SHELF, id },
              { name: name.trim() },
            ),
          );
        }),
      ),
    mark: (id: string, day: string, done: boolean) =>
      Effect.gen(function* () {
        const habit = yield* over(live(id));
        if (yield* over(marked(id, day, done))) yield* tell;
        return yield* over(habitOf(habit));
      }),
    remove: (id: string) =>
      told(
        Effect.gen(function* () {
          yield* live(id);
          yield* habitsTable.habits.delete({ shelf: SHELF, id });
          const checks = yield* checksOf(id);
          yield* Effect.forEach(
            checks,
            ({ value }) =>
              habitsTable.checks.delete({ habit: id, day: value.day }),
            { discard: true },
          );
        }),
      ),
    watch: Stream.unwrap(
      Effect.map(PubSub.subscribe(changed), (subscription) =>
        Stream.concat(
          Stream.succeed(undefined),
          Stream.fromSubscription(subscription),
        ).pipe(Stream.mapEffect(() => list)),
      ),
    ),
  };
});
