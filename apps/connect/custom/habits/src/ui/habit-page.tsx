import { type FormEvent, useId, useState } from 'react';
import { Effect, Exit } from 'effect';
import { ArrowLeftIcon, PencilIcon, Trash2Icon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Field, FieldLabel } from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
import { cn } from '@kestack/web-platform/ui/foundations';
import { currentStreak, longestStreak, weeksEnding } from '../habits/days.ts';
import type { Habit } from '../plugin.ts';
import { daysCount, longDate, monthName, weekdayName } from './calendar.ts';
import { useSandbox } from './sandbox.ts';
import { useSay } from './say.ts';

const WEEKS = 12;

const MAX_NAME = 80;

export function HabitPage({
  habit,
  today,
}: {
  readonly habit: Habit | null;
  readonly today: string;
}) {
  const { navigate } = useSandbox();
  if (habit === null)
    return (
      <main className="mx-auto flex max-w-2xl flex-col items-start gap-4 p-4 sm:p-6">
        <p className="text-body text-muted-foreground">
          This habit is gone: it was deleted, maybe on another device.
        </p>
        <Button variant="secondary" onClick={() => navigate('/')}>
          Back to habits
        </Button>
      </main>
    );
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 p-4 sm:p-6">
      <Heading habit={habit} />
      <Numbers habit={habit} today={today} />
      <Heatmap habit={habit} today={today} />
      <Remove habit={habit} />
    </main>
  );
}

function Heading({ habit }: { readonly habit: Habit }) {
  const { api, navigate, run } = useSandbox();
  const say = useSay();
  const [editing, setEditing] = useState<string | null>(null);
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (editing === null) return;
    const name = editing.trim();
    if (name === '' || name === habit.name) {
      setEditing(null);
      return;
    }
    const renamed = await run(Effect.exit(api.Rename({ id: habit.id, name })));
    if (Exit.isSuccess(renamed)) setEditing(null);
    else say('Could not rename the habit. Try again.', 'error');
  };
  return (
    <header className="flex flex-col gap-4">
      <Button
        variant="ghost"
        size="icon"
        flush="start"
        aria-label="Back to habits"
        onClick={() => navigate('/')}
      >
        <ArrowLeftIcon aria-hidden />
      </Button>
      {editing === null ? (
        <div className="flex items-start gap-2">
          <h1 className="min-w-0 flex-1 text-screen break-words">
            {habit.name}
          </h1>
          <Button
            variant="ghost"
            size="icon"
            flush="end"
            aria-label="Rename"
            onClick={() => setEditing(habit.name)}
          >
            <PencilIcon aria-hidden />
          </Button>
        </div>
      ) : (
        <form
          onSubmit={save}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setEditing(null);
          }}
          className="flex flex-col gap-4"
        >
          <Field>
            <FieldLabel>Name</FieldLabel>
            <Input
              autoFocus
              autoComplete="off"
              enterKeyHint="done"
              maxLength={MAX_NAME}
              value={editing}
              onChange={(event) => setEditing(event.currentTarget.value)}
            />
          </Field>
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setEditing(null)}
            >
              Cancel
            </Button>
            <Button type="submit">Save name</Button>
          </div>
        </form>
      )}
    </header>
  );
}

function Numbers({
  habit,
  today,
}: {
  readonly habit: Habit;
  readonly today: string;
}) {
  const shown = [
    { label: 'Current streak', value: currentStreak(habit.days, today) },
    { label: 'Longest streak', value: longestStreak(habit.days) },
    { label: 'Total days', value: habit.days.length },
  ];
  return (
    <dl className="grid grid-cols-3 gap-4">
      {shown.map(({ label, value }) => (
        <div key={label} className="flex flex-col gap-1">
          <dt className="text-caption text-muted-foreground">{label}</dt>
          <dd className="text-screen tabular-nums">
            {value}
            <span className="sr-only"> {daysCount(value)}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

const firstOfMonth = (weeks: ReadonlyArray<ReadonlyArray<string>>) =>
  weeks.map((week, index) => {
    const starts = week.find((day) => day.endsWith('-01'));
    if (index === 0) {
      const next = weeks.findIndex(
        (later, at) => at > 0 && later.some((day) => day.endsWith('-01')),
      );
      return next === -1 || next > 2 ? monthName(week[0]!) : null;
    }
    return starts === undefined ? null : monthName(starts);
  });

function Heatmap({
  habit,
  today,
}: {
  readonly habit: Habit;
  readonly today: string;
}) {
  const weeks = weeksEnding(today, WEEKS);
  const done = new Set(habit.days);
  const months = firstOfMonth(weeks);
  const first = weeks[0]![0]!;
  const count = habit.days.filter((day) => day >= first && day <= today).length;
  const heading = useId();
  return (
    <section aria-labelledby={heading} className="flex max-w-md flex-col gap-2">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id={heading} className="text-label">
          Last {WEEKS} weeks
        </h2>
        <p className="text-caption text-muted-foreground tabular-nums">
          {daysCount(count)} done
        </p>
      </div>
      <div
        role="img"
        aria-label={`Done on ${daysCount(count)} in the last ${WEEKS} weeks`}
        className="grid grid-cols-[auto_repeat(12,minmax(0,1fr))] gap-1"
      >
        <span />
        {months.map((month, index) => (
          <span
            key={weeks[index]![0]}
            className="text-caption whitespace-nowrap text-muted-foreground"
          >
            {month}
          </span>
        ))}
        {[0, 1, 2, 3, 4, 5, 6].map((row) => (
          <Row key={row} row={row} weeks={weeks} done={done} today={today} />
        ))}
      </div>
    </section>
  );
}

function Row({
  row,
  weeks,
  done,
  today,
}: {
  readonly row: number;
  readonly weeks: ReadonlyArray<ReadonlyArray<string>>;
  readonly done: ReadonlySet<string>;
  readonly today: string;
}) {
  return (
    <>
      <span className="self-center pe-1 text-caption text-muted-foreground">
        {row % 2 === 0 ? weekdayName(weeks[0]![row]!) : ''}
      </span>
      {weeks.map((week) => {
        const day = week[row]!;
        return (
          <span
            key={day}
            title={day > today ? undefined : longDate(day)}
            className={cn(
              'aspect-square rounded-sm',
              day > today
                ? 'bg-transparent'
                : done.has(day)
                  ? 'bg-primary'
                  : 'bg-muted',
              day === today && 'outline-2 outline-offset-1 outline-ring',
            )}
          />
        );
      })}
    </>
  );
}

function Remove({ habit }: { readonly habit: Habit }) {
  const { api, host, navigate, run } = useSandbox();
  const say = useSay();
  const remove = async () => {
    const sure = await run(
      Effect.orElseSucceed(
        host.Confirm({
          title: `Delete “${habit.name}”?`,
          body: 'Every day you ticked off goes with it, on every device. This cannot be undone.',
          confirm: 'Delete habit',
          destructive: true,
        }),
        () => false,
      ),
    );
    if (!sure) return;
    navigate('/');
    const removed = await run(Effect.exit(api.Remove({ id: habit.id })));
    if (Exit.isFailure(removed))
      say(`Could not delete “${habit.name}”. Try again.`, 'error');
  };
  return (
    <div className="flex">
      <Button variant="destructive" onClick={remove}>
        <Trash2Icon aria-hidden />
        Delete habit
      </Button>
    </div>
  );
}
