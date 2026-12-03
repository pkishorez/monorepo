import { useId } from 'react';
import { cn } from '@kestack/web-platform/ui/foundations';
import {
  daysCount,
  longDate,
  weekdayName,
} from '../../../logic/shared/index.ts';
import { WEEKS } from '../logic/shared/index.ts';

type Weeks = ReadonlyArray<ReadonlyArray<string>>;

export function Heatmap({
  weeks,
  months,
  done,
  count,
  today,
}: {
  readonly weeks: Weeks;
  readonly months: ReadonlyArray<string | null>;
  readonly done: ReadonlySet<string>;
  readonly count: number;
  readonly today: string;
}) {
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
  readonly weeks: Weeks;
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
