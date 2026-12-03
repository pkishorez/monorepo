import { Context, type Effect, type Stream } from 'effect';
import type { Habit, HabitNotFound, Listed } from '../../../../plugin.ts';

export class Habits extends Context.Service<Habits, HabitsService>()(
  'Habits/server/Habits',
) {}

export interface HabitsService {
  readonly list: Effect.Effect<ReadonlyArray<Habit>>;
  readonly listed: (today: string) => Effect.Effect<ReadonlyArray<Listed>>;
  readonly watch: Stream.Stream<ReadonlyArray<Habit>>;
  readonly add: (name: string) => Effect.Effect<Habit>;
  readonly rename: (
    id: string,
    name: string,
  ) => Effect.Effect<Habit, HabitNotFound>;
  readonly mark: (
    id: string,
    day: string,
    done: boolean,
  ) => Effect.Effect<Habit, HabitNotFound>;
  readonly remove: (id: string) => Effect.Effect<void, HabitNotFound>;
}
