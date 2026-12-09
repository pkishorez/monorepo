import { useEffect, useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Field, FieldLabel } from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { PlayIcon, SquareIcon } from 'lucide-react';
import { DURATIONS } from '../../shared/pages/index.ts';
import { cn } from '@kestack/web-platform/ui/foundations';
import { CARD, Hint } from './surface.tsx';

/*
 * A timer to hand to the device: what it is for, how long, and Start.
 * Once it runs, the time left as the device shows it, what to try now
 * (leave the app, close it, come back by tapping it), and End.
 */

type Duration = (typeof DURATIONS)[number];

const LONG: Record<Duration, string> = {
  15: '15 s',
  60: '1 min',
  300: '5 min',
};

const clock = (ms: number) => {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

/** The time now, every quarter second while `on`. */
function useNow(on: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    const every = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(every);
  }, [on]);
  return now;
}

export function TimerControls({
  usable,
  title,
  duration,
  running,
  failure,
  tryNow,
  onTitle,
  onDuration,
  onStart,
  onEnd,
}: {
  /** Whether this device can show it: the controls wait for one that can. */
  readonly usable: boolean;
  readonly title: string;
  readonly duration: Duration;
  readonly running: { readonly title: string; readonly endsAt: number } | null;
  readonly failure: string | null;
  /** What to do while it runs, on this device. */
  readonly tryNow: string;
  readonly onTitle: (title: string) => void;
  readonly onDuration: (duration: Duration) => void;
  readonly onStart: () => void;
  readonly onEnd: () => void;
}) {
  const now = useNow(running !== null);
  const left = running === null ? 0 : running.endsAt - now;
  return (
    <div className="space-y-6">
      {running === null ? (
        <form
          className={cn(CARD, 'space-y-5')}
          onSubmit={(event) => {
            event.preventDefault();
            onStart();
          }}
        >
          <Field>
            <FieldLabel>What it’s for</FieldLabel>
            <Input
              value={title}
              disabled={!usable}
              maxLength={40}
              onChange={(event) => onTitle(event.currentTarget.value)}
            />
          </Field>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <SegmentedControl
              aria-label="How long"
              value={String(duration)}
              disabled={!usable}
              onValueChange={(value) => onDuration(Number(value) as Duration)}
            >
              {DURATIONS.map((each) => (
                <SegmentedControlItem key={each} value={String(each)}>
                  {LONG[each]}
                </SegmentedControlItem>
              ))}
            </SegmentedControl>
            <Button type="submit" disabled={!usable}>
              <PlayIcon aria-hidden />
              Start
            </Button>
          </div>
        </form>
      ) : (
        <section
          aria-label="The timer"
          className={cn(CARD, 'space-y-5 text-center')}
        >
          <div className="space-y-1 pt-2">
            <p className="truncate text-label text-muted-foreground">
              {running.title}
            </p>
            <p
              aria-live="off"
              className="text-display font-semibold tracking-tight tabular-nums"
            >
              {left > 0 ? clock(left) : 'Done'}
            </p>
          </div>
          <Hint className="mx-auto max-w-xs text-balance">{tryNow}</Hint>
          <Button variant="secondary" onClick={onEnd}>
            <SquareIcon aria-hidden />
            End
          </Button>
        </section>
      )}
      {failure !== null && (
        <Hint aria-live="polite" tone="error">
          {failure}
        </Hint>
      )}
    </div>
  );
}
