import {
  Freshness,
  freshness,
} from '@kestack/web-platform/ui/blocks/freshness';
import { Button } from '@kestack/web-platform/ui/components/button';
import { useState } from 'react';
import { Panel, useClock } from '../../../shared/panel/index.ts';

/*
 * What freshness says at each age, read against the reader's own clock;
 * and one Freshness on screen, saying it again as time passes.
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const AGES: ReadonlyArray<{ readonly label: string; readonly ago: number }> = [
  { label: '20 seconds', ago: 20_000 },
  { label: '4 minutes', ago: 4 * MINUTE },
  { label: '59 minutes', ago: 59 * MINUTE },
  { label: '3 hours', ago: 3 * HOUR },
  { label: '1 day', ago: DAY },
  { label: '4 days', ago: 4 * DAY },
  { label: '3 weeks', ago: 21 * DAY },
];

/** What it says at each age, from now: read once the page runs, in the reader's time zone. */
export function Ages() {
  const now = useClock();
  return (
    <Panel>
      <table className="w-full text-left text-body">
        <thead>
          <tr className="text-caption text-muted-foreground">
            <th className="px-3 py-2 font-normal">How long ago</th>
            <th className="px-3 py-2 font-normal">It says</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {AGES.map(({ label, ago }) => (
            <tr key={label}>
              <td className="px-3 py-2 text-muted-foreground">{label}</td>
              <td className="px-3 py-2 font-medium tabular-nums">
                {now === null ? '…' : freshness(now - ago, now)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  );
}

/** One on screen, from when the button was last pressed. */
export function Live() {
  const now = useClock();
  const [synced, setSynced] = useState<number | null>(null);
  const at = synced ?? (now === null ? null : now - 2 * MINUTE);
  return (
    <Panel>
      <div className="flex items-center justify-between gap-3 rounded-xl border border-border px-4 py-3">
        <span className="text-label">
          Synced {at === null ? '…' : <Freshness at={at} />}
        </span>
        <Button variant="ghost" onClick={() => setSynced(Date.now())}>
          Sync now
        </Button>
      </div>
    </Panel>
  );
}
