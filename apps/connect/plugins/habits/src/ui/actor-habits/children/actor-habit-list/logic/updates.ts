import { Router } from '@kestack/kabuki/routing';
import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { habitRouteOf } from '../../../logic/shared/index.ts';
import { add, mark } from './commands.ts';
import {
  flipKey,
  type HabitListShape,
  isDone,
  liveFlips,
} from './shared/index.ts';

const without = <A>(flips: Readonly<Record<string, A>>, key: string) =>
  Object.fromEntries(Object.entries(flips).filter(([kept]) => kept !== key));

export const init: InitOf<typeof HabitListShape> = () => ({
  model: { draft: '', flips: {} },
});

export const updates: UpdatesOf<typeof HabitListShape> = {
  Drafted: ({ name }) => ({ model: { draft: name } }),
  AddAsked: (_, { model }) => {
    const name = model.draft.trim();
    return name === '' ? {} : { model: { draft: '' }, command: add({ name }) };
  },
  AddEnded: ({ name, added }, { model }) =>
    added || model.draft !== '' ? {} : { model: { draft: name } },
  DayToggled: ({ id, day }, data) => {
    const { model, props } = data;
    const habit = props.habits.find((each) => each.id === id);
    const key = flipKey(id, day);
    const flip = model.flips[key];
    if (habit === undefined || (flip !== undefined && !flip.settled)) return {};
    const done = !isDone(data, habit, day);
    return {
      model: {
        flips: {
          ...liveFlips(data),
          [key]: { done, settled: false, count: props.count },
        },
      },
      command: mark({ id, name: habit.name, day, done, today: props.today }),
    };
  },
  MarkEnded: ({ id, day, done, marked }, data) => {
    const flips = liveFlips(data);
    const key = flipKey(id, day);
    const holds =
      data.props.habits.find((habit) => habit.id === id)?.days.includes(day) ??
      false;
    return {
      model: {
        flips:
          !marked || holds === done
            ? without(flips, key)
            : {
                ...flips,
                [key]: { done, settled: true, count: data.props.count },
              },
      },
    };
  },
  HabitOpened: ({ id }) => ({ command: Router.push(habitRouteOf(id)) }),
};
