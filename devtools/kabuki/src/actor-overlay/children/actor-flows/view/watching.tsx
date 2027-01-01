import { ChevronDownIcon, ChevronUpIcon } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { isCurrent } from '../shared/index.ts';
import type { PartRow } from '../shape.ts';
import { Bar } from './bar.tsx';
import { Glance } from './glance.tsx';
import { Scroll } from './scroll.tsx';
import { Spreads } from './spreads.tsx';
import { Timeline } from './timeline.tsx';

export function Watching({
  rows,
  said,
  isSpread,
  onSpread,
  onSeek,
  top,
  back,
  toggle,
  controls,
}: {
  readonly rows: ReadonlyArray<PartRow>;
  readonly said: string | null;
  readonly isSpread: boolean;
  readonly onSpread: ((isSpread: boolean) => void) | null;
  readonly onSeek: (to: number) => void;
  readonly top: (action: ReactNode) => ReactNode;
  readonly back: ReactNode;
  readonly toggle: ReactNode;
  readonly controls: ReactNode;
}) {
  const [scrubbed, setScrubbed] = useState<number | null>(null);
  const current = rows.findIndex(isCurrent);
  const bar = (
    <Bar
      rows={rows}
      scrubbed={scrubbed}
      onScrub={setScrubbed}
      onSeek={onSeek}
    />
  );
  const spread = onSpread !== null && (
    <Button
      variant="quiet"
      size="icon"
      aria-label="All steps"
      aria-expanded={isSpread}
      onClick={() => onSpread(!isSpread)}
    >
      {isSpread ? (
        <ChevronDownIcon aria-hidden />
      ) : (
        <ChevronUpIcon aria-hidden />
      )}
    </Button>
  );
  if (onSpread !== null && !isSpread)
    return (
      <Spreads isSpread={false} onSpread={onSpread}>
        <div className="flex items-center gap-1 px-1.5 pt-1.5">
          {back}
          <Glance
            rows={rows}
            at={scrubbed ?? (current === -1 ? rows.length - 1 : current)}
            said={scrubbed === null ? said : null}
            isHeld={scrubbed !== null}
            onSeek={onSeek}
          />
          {toggle}
          {spread}
        </div>
        {bar}
      </Spreads>
    );
  const all = (
    <>
      {top(spread)}
      <Scroll>
        <Timeline rows={rows} at={scrubbed} onSeek={onSeek} />
      </Scroll>
    </>
  );
  return (
    <>
      {onSpread === null ? (
        all
      ) : (
        <Spreads isSpread onSpread={onSpread}>
          {all}
        </Spreads>
      )}
      <div className="flex shrink-0 flex-col border-t border-border pt-1">
        {bar}
        {controls}
      </div>
    </>
  );
}
