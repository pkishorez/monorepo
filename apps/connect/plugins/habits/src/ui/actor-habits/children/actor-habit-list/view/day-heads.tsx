import { cn } from '@kestack/web-platform/ui/foundations';
import { dateNumber, weekdayLetter } from '../../../logic/shared/index.ts';
import { placed } from './placed.ts';

export function DayHeads({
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
            placed(index, days.length),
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
