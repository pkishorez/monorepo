import { type FormEvent, useRef, useState } from 'react';
import { Effect, Exit } from 'effect';
import { CalendarCheckIcon, CheckIcon } from 'lucide-react';
import {
  List,
  ListCaption,
  ListChevron,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Input } from '@kestack/web-platform/ui/components/input';
import { cn } from '@kestack/web-platform/ui/foundations';
import { currentStreak, lastDays } from '../habits/days.ts';
import type { Habit } from '../plugin.ts';
import { dateNumber, inARow, longDate, weekdayLetter } from './calendar.ts';
import { useMarking } from './marking.ts';
import { useSandbox } from './sandbox.ts';
import { useSay } from './say.ts';

const SHOWN = 14;

const NARROW = 7;

const MAX_NAME = 80;

const OLDER_ONLY_WIDE = 'hidden sm:pointer-fine:flex md:flex';

const placed = (index: number) =>
  index < SHOWN - NARROW ? OLDER_ONLY_WIDE : '';

export function HabitList({
  habits,
  today,
}: {
  readonly habits: ReadonlyArray<Habit>;
  readonly today: string;
}) {
  const days = lastDays(today, SHOWN);
  const marking = useMarking(habits, today);
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 p-4 sm:p-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-screen">Habits</h1>
        <p className="text-body text-muted-foreground">{longDate(today)}</p>
      </header>
      <AddHabit />
      {habits.length === 0 ? (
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
          <DayHeads days={days} today={today} />
          <List aria-label="Habits">
            {habits.map((habit) => (
              <HabitRow
                key={habit.id}
                habit={habit}
                days={days}
                today={today}
                isDone={(day) => marking.isDone(habit, day)}
                toggle={(day) => marking.toggle(habit, day)}
              />
            ))}
          </List>
        </section>
      )}
    </main>
  );
}

function AddHabit() {
  const { api, run } = useSandbox();
  const say = useSay();
  const [name, setName] = useState('');
  const field = useRef<HTMLInputElement>(null);
  const add = async (event: FormEvent) => {
    event.preventDefault();
    const wanted = name.trim();
    field.current?.focus();
    if (wanted === '') return;
    setName('');
    const added = await run(Effect.exit(api.Add({ name: wanted })));
    if (Exit.isFailure(added)) {
      setName((now) => (now === '' ? wanted : now));
      say(`Could not add “${wanted}”. Try again.`, 'error');
    }
  };
  return (
    <form onSubmit={add} className="flex gap-2">
      <Input
        ref={field}
        aria-label="New habit"
        placeholder="Add a habit"
        autoComplete="off"
        enterKeyHint="done"
        maxLength={MAX_NAME}
        value={name}
        onChange={(event) => setName(event.currentTarget.value)}
        className="min-w-0 flex-1"
      />
      <Button type="submit">Add habit</Button>
    </form>
  );
}

function DayHeads({
  days,
  today,
}: {
  readonly days: ReadonlyArray<string>;
  readonly today: string;
}) {
  return (
    <div aria-hidden className="flex gap-1">
      {days.map((day, index) => (
        <span
          key={day}
          className={cn(
            'flex w-control flex-col items-center gap-0.5 text-caption tabular-nums',
            day === today ? 'text-foreground' : 'text-muted-foreground',
            placed(index),
          )}
        >
          <span>{weekdayLetter(day)}</span>
          <span
            className={cn(
              'grid size-6 place-items-center rounded-full',
              day === today && 'bg-foreground font-medium text-background',
            )}
          >
            {dateNumber(day)}
          </span>
        </span>
      ))}
    </div>
  );
}

function HabitRow({
  habit,
  days,
  today,
  isDone,
  toggle,
}: {
  readonly habit: Habit;
  readonly days: ReadonlyArray<string>;
  readonly today: string;
  readonly isDone: (day: string) => boolean;
  readonly toggle: (day: string) => Promise<void>;
}) {
  const { navigate } = useSandbox();
  const done = days.filter(isDone);
  const streak = currentStreak(
    [...habit.days.filter((day) => !days.includes(day)), ...done],
    today,
  );
  const caption =
    streak === 0
      ? 'No streak yet'
      : isDone(today)
        ? inARow(streak)
        : `${inARow(streak)}, today still to do`;
  return (
    <ListItem>
      <button
        type="button"
        {...ROW_DATA}
        onClick={() => navigate(`/h/${habit.id}`)}
        className={rowClass({ lines: 2 })}
      >
        <ListText>
          <ListTitle>{habit.name}</ListTitle>
          <ListCaption>{caption}</ListCaption>
        </ListText>
        <ListChevron />
      </button>
      <div
        role="group"
        aria-label={`${habit.name}, the last days`}
        className="flex gap-1 px-(--gutter) pb-3"
      >
        {days.map((day, index) => {
          const on = isDone(day);
          return (
            <Button
              key={day}
              variant={on ? 'primary' : 'secondary'}
              size="icon"
              aria-pressed={on}
              aria-label={`${longDate(day)}${day === today ? ', today' : ''}`}
              onClick={() => void toggle(day)}
              className={placed(index)}
            >
              {on && <CheckIcon aria-hidden />}
            </Button>
          );
        })}
      </div>
    </ListItem>
  );
}
