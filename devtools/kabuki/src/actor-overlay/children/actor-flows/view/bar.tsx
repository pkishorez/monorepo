import { useEffect, useRef } from 'react';
import { GestureZone, useGesture } from '@kestack/use-gesture';
import { cn, feedback } from '@kestack/web-platform/ui/foundations';
import { isCurrent } from '../shared/index.ts';
import type { PartRow } from '../shape.ts';

const STARTS = 6;

const MOVES = 'duration-200 ease-out motion-reduce:transition-none';

interface Scrub {
  readonly from: number;
  readonly stop: () => void;
  to: number | null;
}

function Finger({
  count,
  onScrub,
  onSeek,
}: {
  readonly count: number;
  readonly onScrub: (to: number | null) => void;
  readonly onSeek: (to: number) => void;
}) {
  const box = useRef<HTMLSpanElement>(null);
  const scrub = useRef<Scrub | null>(null);
  const stepAt = (x: number) => {
    const { left, width } = box.current?.getBoundingClientRect() ?? {
      left: 0,
      width: 1,
    };
    const at = Math.floor(((x - left) / width) * count);
    return Math.min(Math.max(at, 0), count - 1);
  };
  const follow = (x: number) => {
    const now = scrub.current;
    if (now === null) return;
    if (now.to === null && Math.abs(x - now.from) < STARTS) return;
    const to = stepAt(x);
    if (to === now.to) return;
    now.to = to;
    feedback('pass');
    onScrub(to);
  };
  useGesture({
    captures: () => true,
    onStart: (pointers) => {
      const [first] = pointers.values();
      if (first === undefined) return;
      scrub.current = {
        from: first.x.get(),
        stop: first.x.on('change', follow),
        to: null,
      };
    },
    onEnd: (_pointers, { interrupted, preventClick }) => {
      const now = scrub.current;
      scrub.current = null;
      now?.stop();
      if (now === null || now.to === null) return;
      preventClick();
      onScrub(null);
      if (!interrupted) onSeek(now.to);
    },
  });
  useEffect(
    () => () => {
      if (scrub.current === null) return;
      scrub.current.stop();
      scrub.current = null;
      onScrub(null);
    },
    [onScrub],
  );
  return (
    <span
      ref={box}
      aria-hidden
      className="pointer-events-none absolute inset-x-4 inset-y-0"
    />
  );
}

export function Bar({
  rows,
  scrubbed,
  onScrub,
  onSeek,
}: {
  readonly rows: ReadonlyArray<PartRow>;
  readonly scrubbed: number | null;
  readonly onScrub: (to: number | null) => void;
  readonly onSeek: (to: number) => void;
}) {
  return (
    <GestureZone
      role="group"
      aria-label="Go to a step"
      className="relative flex shrink-0 px-4"
    >
      <Finger count={rows.length} onScrub={onScrub} onSeek={onSeek} />
      {rows.map((row, index) => {
        const isHere = scrubbed === null ? isCurrent(row) : index === scrubbed;
        const at = scrubbed === null ? row.share : 0;
        const ink = row.mark === 'Failed' ? 'bg-destructive' : 'bg-foreground';
        return (
          <button
            key={index}
            type="button"
            aria-label={`Go to step ${index + 1}`}
            aria-current={isHere ? 'step' : undefined}
            onClick={() => onSeek(index)}
            className="group flex h-11 min-w-0 flex-1 touch-manipulation items-center px-0.5 outline-none pointer-fine:h-6"
          >
            <span className="relative flex flex-1 items-center">
              <span
                className={cn(
                  'h-1 flex-1 overflow-hidden rounded-full group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-ring pointer-fine:group-hover:bg-foreground/35',
                  isHere ? 'bg-foreground/35' : 'bg-foreground/12',
                )}
              >
                <span
                  style={{ scale: `${row.share} 1` }}
                  className={cn(
                    'block size-full origin-left transition-[scale]',
                    MOVES,
                    ink,
                  )}
                />
              </span>
              {isHere && (
                <span
                  aria-hidden
                  style={{ translate: `${at * 100}%` }}
                  className={cn(
                    'pointer-events-none absolute inset-0 flex items-center',
                    scrubbed === null && ['transition-[translate]', MOVES],
                  )}
                >
                  <span
                    className={cn(
                      'size-3 shrink-0 -translate-x-1/2 rounded-full ring-2 ring-popover',
                      ink,
                    )}
                  />
                </span>
              )}
            </span>
          </button>
        );
      })}
    </GestureZone>
  );
}
