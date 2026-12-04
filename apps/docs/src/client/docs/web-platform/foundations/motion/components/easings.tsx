import { useState } from 'react';
import { EASINGS } from '@kestack/web-platform/ui/foundations';
import type { Curve, Easing } from '@kestack/web-platform/ui/foundations';
import { Panel, Uses } from '../../../shared/panel/index.ts';

/*
 * The three curves, each drawn as its shape and run on a dot. Play moves
 * every dot across at once, slowed to a second so the shapes can be told
 * apart; in an app they run at 150 to 250ms. Tailwind finds class names
 * by reading the source, so each curve's class is written out in full.
 */

const CLASS = {
  out: 'ease-out',
  'in-out': 'ease-in-out',
  in: 'ease-in',
} as const satisfies Record<Easing['name'], string>;

function Shape({ curve }: { readonly curve: Curve }) {
  const [x1, y1, x2, y2] = curve;
  // Time runs left to right and progress bottom to top, in a 40 by 40 box.
  const at = (x: number, y: number) => `${x * 40} ${40 - y * 40}`;
  return (
    <svg
      viewBox="-2 -2 44 44"
      aria-hidden
      className="size-12 shrink-0 overflow-visible"
    >
      <rect width="40" height="40" className="fill-muted" rx="4" />
      <path
        d={`M ${at(0, 0)} C ${at(x1, y1)}, ${at(x2, y2)}, ${at(1, 1)}`}
        className="fill-none stroke-foreground"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Easings() {
  const [played, setPlayed] = useState(false);
  return (
    <Panel>
      <div className="space-y-3">
        <ol className="divide-y divide-border rounded-xl border border-border">
          {EASINGS.map((easing) => (
            <li key={easing.name} className="space-y-3 p-4">
              <div className="flex gap-4">
                <Shape curve={easing.curve} />
                <div className="min-w-0 space-y-1">
                  <h4 className="text-label">
                    {easing.title}
                    <span className="ms-2 font-mono text-[11px] font-normal text-muted-foreground">
                      {CLASS[easing.name]}
                    </span>
                  </h4>
                  <p className="text-caption text-muted-foreground">
                    {easing.what}
                  </p>
                  <Uses uses={easing.uses} />
                </div>
              </div>
              <div className="relative h-6 rounded-full bg-muted">
                <div
                  className={`absolute inset-y-0 start-0 end-6 transition-transform duration-1000 motion-reduce:transition-none ${CLASS[easing.name]} ${played ? 'translate-x-full' : ''}`}
                >
                  <span className="absolute inset-y-0 start-0 size-6 rounded-full bg-primary" />
                </div>
              </div>
            </li>
          ))}
        </ol>
        <button
          type="button"
          onClick={() => setPlayed((now) => !now)}
          className="rounded-md bg-primary px-3 py-1.5 text-label text-primary-foreground"
        >
          {played ? 'Back' : 'Play'}
        </button>
      </div>
    </Panel>
  );
}
