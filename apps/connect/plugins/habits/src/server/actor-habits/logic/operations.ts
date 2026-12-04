import { Clock, Effect, Stream } from 'effect';
import type { InstanceOf, OperationsOf } from '@kestack/kabuki/types';
import {
  currentStreak,
  doneIn,
  type Habit,
  HabitNotFound,
} from '../../../contract/index.ts';
import { habitsTable } from '../../db/index.ts';
import { type HabitsMessage, type HabitsShape, SHELF } from './shared/index.ts';

const WINDOW = 30;

type Held = InstanceOf<typeof HabitsShape>;

type Asker = Parameters<
  NonNullable<OperationsOf<typeof HabitsShape>['list']>
>[0];

const isRead = (held: Held) => held.state._tag !== 'Opening';

const habitsIn = ({ state, model }: Held) =>
  state._tag === 'Failed'
    ? Effect.die(new Error(`The habits could not be read: ${state.why}`))
    : Effect.succeed(model.habits);

const opened = (self: Asker) => Effect.flatMap(self.until(isRead), habitsIn);

const habitIn = (self: Asker, id: string) =>
  Effect.flatMap(opened(self), (habits) => {
    const habit = habits.find((each) => each.id === id);
    return habit === undefined
      ? Effect.fail(new HabitNotFound({ id }))
      : Effect.succeed(habit);
  });

const told = (self: Asker, message: HabitsMessage, id: string) =>
  Effect.andThen(self.send(message), habitIn(self, id));

const checked = (id: string, day: string, done: boolean) =>
  Effect.gen(function* () {
    const check = yield* habitsTable.checks.get({ habit: id, day });
    if (!done) yield* habitsTable.checks.delete({ habit: id, day });
    else if (check === null)
      yield* habitsTable.checks.insert({ habit: id, day });
    else yield* habitsTable.checks.restore({ habit: id, day });
  });

export const operations = {
  watch: (self) =>
    self.changes.pipe(
      Stream.filter(isRead),
      Stream.mapEffect(habitsIn),
      Stream.changes,
    ),
  list: (self, { today }) =>
    Effect.map(opened(self), (habits) =>
      habits.map(({ id, name, days }) => ({
        id,
        name,
        streak: currentStreak(days, today),
        days: doneIn(days, today, WINDOW),
      })),
    ),
  add: (self, { name }) =>
    Effect.gen(function* () {
      yield* opened(self);
      const { value } = yield* Effect.orDie(
        habitsTable.habits.insert({
          id: crypto.randomUUID(),
          shelf: SHELF,
          name,
          createdAt: yield* Clock.currentTimeMillis,
        }),
      );
      const habit: Habit = {
        id: value.id,
        name: value.name,
        createdAt: value.createdAt,
        days: [],
      };
      yield* self.send({ _tag: 'Added', habit });
      return habit;
    }),
  rename: (self, { id, name }) =>
    Effect.gen(function* () {
      yield* habitIn(self, id);
      yield* Effect.orDie(
        habitsTable.habits.getAndUpdate({ shelf: SHELF, id }, { name }),
      );
      return yield* told(self, { _tag: 'Renamed', id, name }, id);
    }),
  mark: (self, { id, day, done }) =>
    Effect.gen(function* () {
      const habit = yield* habitIn(self, id);
      if (habit.days.includes(day) === done) return habit;
      yield* Effect.orDie(checked(id, day, done));
      return yield* told(self, { _tag: 'Marked', id, day, done }, id);
    }),
  remove: (self, { id }) =>
    Effect.gen(function* () {
      const habit = yield* habitIn(self, id);
      yield* Effect.orDie(
        Effect.gen(function* () {
          yield* habitsTable.habits.delete({ shelf: SHELF, id });
          yield* Effect.forEach(
            habit.days,
            (day) => habitsTable.checks.delete({ habit: id, day }),
            { discard: true },
          );
        }),
      );
      yield* self.send({ _tag: 'Removed', id });
    }),
} satisfies OperationsOf<typeof HabitsShape>;
