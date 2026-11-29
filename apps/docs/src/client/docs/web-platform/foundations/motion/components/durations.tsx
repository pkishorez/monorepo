import { useState } from 'react';
import { DURATIONS, exitOf } from '@kestack/web-platform/ui/foundations';
import { Panel, Uses } from '../../../shared/panel/index.ts';

/*
 * The four durations, at full speed: Show brings a card into each box
 * the way a layer enters, fading up from 95%, and Hide takes it out on
 * the step below. Each class is written out in full for Tailwind.
 */

const CLASS = {
  150: 'duration-150',
  200: 'duration-200',
  250: 'duration-250',
  350: 'duration-350',
} as const satisfies Record<(typeof DURATIONS)[number]['ms'], string>;

type Step = keyof typeof CLASS;

export function Durations() {
  const [shown, setShown] = useState(false);
  return (
    <Panel>
      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          {DURATIONS.map((duration) => (
            <article
              key={duration.ms}
              className="flex flex-col gap-3 rounded-xl border border-border p-4"
            >
              <div className="flex h-20 items-center justify-center rounded-lg bg-muted">
                <div
                  className={`rounded-md border border-border bg-popover px-3 py-2 text-label text-popover-foreground transition-[opacity,scale] ease-out motion-reduce:transition-opacity ${CLASS[(shown ? duration.ms : exitOf(duration.ms)) as Step]} ${shown ? 'scale-100 opacity-100' : 'scale-95 opacity-0 motion-reduce:scale-100'}`}
                >
                  {duration.title}
                </div>
              </div>
              <div className="space-y-1">
                <h4 className="text-label">
                  {duration.title}
                  <span className="ms-2 font-mono text-[11px] font-normal text-muted-foreground tabular-nums">
                    {`duration-${duration.ms}`}
                    {exitOf(duration.ms) !== duration.ms
                      ? `, exit duration-${exitOf(duration.ms)}`
                      : ''}
                  </span>
                </h4>
                <p className="text-caption text-muted-foreground">
                  {duration.what}
                </p>
              </div>
              <Uses uses={duration.uses} />
            </article>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setShown((now) => !now)}
          className="rounded-md bg-primary px-3 py-1.5 text-label text-primary-foreground"
        >
          {shown ? 'Hide' : 'Show'}
        </button>
      </div>
    </Panel>
  );
}
