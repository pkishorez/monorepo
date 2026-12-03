import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { HabitList, HabitListView } from './children/actor-habit-list/index.ts';
import {
  HabitScreen,
  HabitScreenView,
} from './children/actor-habit-screen/index.ts';
import {
  data,
  habitPropsOf,
  init,
  HabitPage,
  HabitsShape,
  listPropsOf,
  openIds,
  updates,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const Habits = HabitsShape.build({
  init,
  on: updates,
  data,
  pages: { Habit: HabitPage.build() },
  children: {
    list: Actor.child(HabitList, { props: listPropsOf }),
    habit: Actor.child(HabitScreen, {
      each: openIds,
      input: (_, id) => ({ id }),
      props: habitPropsOf,
      emits: {
        Renamed: ({ id, name }) => ({ _tag: 'RenameAsked', id, name }),
        RemoveConfirmed: ({ id, name }) => ({
          _tag: 'RemoveConfirmed',
          id,
          name,
        }),
      },
    }),
  },
});

export const HabitsView = View.make(Habits, (self) => (
  <Body
    {...self}
    list={<HabitListView instance={self.children.list} />}
    habit={self.children.habit.map((each) => (
      <HabitScreenView key={each.key} instance={each} />
    ))}
  />
));
