import { useLayoutEffect, useRef } from 'react';
import { tension, useSwipe } from '@kestack/use-gesture';
import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useTransform,
} from 'motion/react';
import {
  cn,
  feedback,
  isMotionReduced,
  SPRING,
} from '@kestack/web-platform/ui/foundations';
import type { PartRow } from '../shape.ts';

const PULL = 24;

type Way = 1 | -1;

interface Taken {
  readonly by: Way;
  readonly at: number;
  readonly page: number;
}

function Step({
  row: { name, about, acts, why },
  said,
  isShown,
}: {
  readonly row: PartRow;
  readonly said: string;
  readonly isShown: boolean;
}) {
  const act = acts.find(({ mark }) => mark === 'Now' || mark === 'Failed');
  const more = why ?? act?.says ?? about;
  return (
    <div
      aria-hidden={!isShown}
      className="flex w-full shrink-0 flex-col justify-center pe-1"
    >
      <p
        aria-current={isShown ? 'step' : undefined}
        className="truncate text-label"
      >
        {name}
      </p>
      <p
        className={cn(
          'text-caption tabular-nums',
          why === null
            ? 'truncate text-muted-foreground'
            : 'line-clamp-3 wrap-anywhere text-destructive',
        )}
      >
        <span role={isShown ? 'status' : undefined}>{said}</span>
        {more !== null && <span aria-hidden> · </span>}
        {more !== null && <span>{more}</span>}
      </p>
    </div>
  );
}

export function Glance({
  rows,
  at,
  said,
  isHeld,
  onSeek,
}: {
  readonly rows: ReadonlyArray<PartRow>;
  readonly at: number;
  readonly said: string | null;
  readonly isHeld: boolean;
  readonly onSeek: (to: number) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const page = useMotionValue(at);
  const x = useTransform(page, (now) => `${-100 * now}%`);
  const taken = useRef<Taken | null>(null);
  const width = () => box.current?.clientWidth || innerWidth;

  const settle = (to: number, velocity = 0) => {
    if (isHeld || isMotionReduced() || Math.abs(to - page.get()) > 1.5)
      page.jump(to);
    else animate(page, to, { ...SPRING, velocity });
  };
  const settled = useRef(settle);
  settled.current = settle;
  useLayoutEffect(() => {
    if (taken.current === null) settled.current(at);
  }, [at]);

  const takenBy = (by: Way) =>
    taken.current?.by === by ? taken.current : null;
  const isThere = (to: number) => rows[to] !== undefined;
  const towards = (by: Way) => ({
    travel: () => ({ span: width() }),
    onStart: () => {
      page.stop();
      taken.current = { by, at, page: page.get() };
    },
    onPass: () => {
      if (isThere((takenBy(by)?.at ?? at) + by)) feedback('pass');
    },
    onCommit: ({ velocity }: { readonly velocity: number }) => {
      const to = (takenBy(by)?.at ?? at) + by;
      taken.current = null;
      if (!isThere(to)) return settle(at);
      settle(to, (by * velocity) / width());
      onSeek(to);
    },
    onCancel: () => {
      if (takenBy(by) === null) return;
      taken.current = null;
      settle(at);
    },
  });
  const follow = (by: Way) => (offset: number) => {
    const from = takenBy(by);
    if (from === null) return;
    const moved = isThere(from.at + by) ? offset : tension(offset, PULL);
    page.set(from.page + (by * moved) / width());
  };
  const ahead = useSwipe({ direction: 'left', ...towards(1) });
  const back = useSwipe({ direction: 'right', ...towards(-1) });
  useMotionValueEvent(ahead.offset, 'change', follow(1));
  useMotionValueEvent(back.offset, 'change', follow(-1));

  return (
    <div ref={box} className="min-w-0 flex-1 overflow-hidden">
      <motion.div style={{ x }} className="flex">
        {rows.map((row, index) => (
          <Step
            key={index}
            row={row}
            said={
              index === at && said !== null
                ? said
                : `${index + 1} of ${rows.length}`
            }
            isShown={index === at}
          />
        ))}
      </motion.div>
    </div>
  );
}
