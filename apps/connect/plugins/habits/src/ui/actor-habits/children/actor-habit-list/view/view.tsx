import { CalendarCheckIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { List } from '@kestack/web-platform/ui/blocks/list';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { longDate } from '../../../logic/shared/index.ts';
import {
  captionOf,
  type HabitListShape,
  isDone,
  shownDays,
} from '../logic/shared/index.ts';
import { AddHabit } from './add-habit.tsx';
import { DayHeads } from './day-heads.tsx';
import { HabitRow } from './habit-row.tsx';

type BodyProps = ViewPropsOf<typeof HabitListShape>;

export function Body(self: BodyProps) {
  const { model, props, send } = self;
  const days = shownDays(self);
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 p-4 sm:p-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-screen">Habits</h1>
        <p className="text-body text-muted-foreground">
          {longDate(props.today)}
        </p>
      </header>
      <AddHabit
        draft={model.draft}
        onDraft={(name) => send({ _tag: 'Drafted', name })}
        onAdd={() => send({ _tag: 'AddAsked' })}
      />
      {props.habits.length === 0 ? (
        <Empty>
          <EmptyIcon>
            <CalendarCheckIcon />
          </EmptyIcon>
          <EmptyTitle>No habits yet</EmptyTitle>
          <EmptyDescription>
            Name something you want to do every day, like “Read 20 pages”. Tick
            it off here, from any device, and keep the streak going.
          </EmptyDescription>
        </Empty>
      ) : (
        <section aria-label="Your habits" className="flex flex-col gap-2">
          <DayHeads days={days} today={props.today} />
          <List aria-label="Habits">
            {props.habits.map((habit) => (
              <HabitRow
                key={habit.id}
                name={habit.name}
                caption={captionOf(self, habit)}
                days={days}
                done={days.map((day) => isDone(self, habit, day))}
                today={props.today}
                onOpen={() => send({ _tag: 'HabitOpened', id: habit.id })}
                onToggle={(day) =>
                  send({ _tag: 'DayToggled', id: habit.id, day })
                }
              />
            ))}
          </List>
        </section>
      )}
    </main>
  );
}
