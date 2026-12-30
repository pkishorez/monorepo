import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'motion/react';
import { CheckIcon, CircleAlertIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  GestureProvider,
  GestureZone,
  usePullToRefresh,
} from '@kestack/use-gesture';
import { cn, feedback, SPRING } from '../../foundations/index.ts';
import {
  REFRESH_ARC_CLASS,
  REFRESH_BAND_CLASS,
  REFRESH_MOVING_CLASS,
  REFRESH_PART_CLASS,
  REFRESH_ZONE_CLASS,
} from './styles.ts';

export type PageRefresh = {
  /** Whether it is asking now, however it was started: its band shows either way. */
  readonly busy: boolean;
  /** Whether the last one failed. */
  readonly failed: boolean;
  /** What it says, in the page's language: while it asks, to screen readers, then how it ended. */
  readonly words: {
    readonly busy: string;
    readonly done: string;
    readonly failed: string;
  };
  /** Pulled down past its distance and let go. */
  readonly onRefresh: () => void;
};

const BAND = 56;

const ASKS_AT_LEAST = 500;

const SAYS_DONE_FOR = 400;

const SAYS_FAILED_FOR = 1500;

const TURNING = 0.75;

function Moving({
  refresh,
  children,
}: {
  readonly refresh: PageRefresh;
  readonly children: ReactNode;
}) {
  const { busy, failed, words } = refresh;
  const still = useReducedMotion() === true;
  const [phase, setPhase] = useState<'idle' | 'asking' | 'ended' | 'left'>(
    'idle',
  );
  const since = useRef(0);
  const held = useMotionValue(0);
  const open = phase === 'asking' || phase === 'ended';
  const start = () => {
    since.current = Date.now();
    setPhase('asking');
  };
  const pull = usePullToRefresh({
    distance: BAND,
    enabled: !open,
    onPass: () => feedback('pass'),
    onRefresh: () => {
      held.jump(pull.y.get());
      start();
      refresh.onRefresh();
    },
  });
  const y = useTransform(() => Math.max(pull.y.get(), held.get()));
  const shown = useTransform(y, [BAND / 3, BAND], [0, 1]);
  const drawn = useTransform(pull.progress, [0, 1], [0, TURNING]);
  const turned = useTransform(pull.progress, [0, 1], [-180, 0]);

  useEffect(() => {
    if (busy && !open) start();
  }, [busy, open]);

  const pulled = pull.state !== 'idle';
  useEffect(() => {
    if (pulled && phase === 'left') setPhase('idle');
  }, [pulled, phase]);

  useEffect(() => {
    if (phase !== 'asking' || busy) return;
    const left = since.current + ASKS_AT_LEAST - Date.now();
    const ending = setTimeout(() => setPhase('ended'), Math.max(0, left));
    return () => clearTimeout(ending);
  }, [busy, phase]);

  useEffect(() => {
    if (phase !== 'ended') return;
    const leaving = setTimeout(
      () => setPhase('left'),
      failed ? SAYS_FAILED_FOR : SAYS_DONE_FOR,
    );
    return () => clearTimeout(leaving);
  }, [phase, failed]);

  useEffect(() => {
    const to = open ? BAND : 0;
    if (still) return held.jump(to);
    const run = animate(held, to, SPRING);
    return () => run.stop();
  }, [held, open, still]);

  const ended = phase === 'ended' || phase === 'left';
  const turning = phase === 'asking';
  return (
    <>
      <motion.div
        data-slot="page-refresh"
        data-phase={phase}
        style={{ opacity: shown }}
        className={REFRESH_BAND_CLASS}
      >
        <span
          aria-hidden
          className={cn(REFRESH_PART_CLASS, ended && 'opacity-0')}
        >
          <motion.svg
            viewBox="0 0 24 24"
            style={{ rotate: turning ? 0 : turned }}
            className={cn(
              REFRESH_ARC_CLASS,
              turning && 'animate-spin motion-reduce:animate-pulse',
            )}
          >
            <motion.circle
              cx="12"
              cy="12"
              r="9"
              style={{ pathLength: turning ? TURNING : drawn }}
            />
          </motion.svg>
        </span>
        <span
          aria-hidden
          className={cn(
            REFRESH_PART_CLASS,
            !ended && 'scale-96 opacity-0 motion-reduce:scale-100',
          )}
        >
          {failed ? (
            <CircleAlertIcon className="size-4" />
          ) : (
            <CheckIcon className="size-4" />
          )}
          {failed ? words.failed : words.done}
        </span>
        <span role="status" className="sr-only">
          {phase === 'asking' && words.busy}
          {phase === 'ended' && (failed ? words.failed : words.done)}
        </span>
      </motion.div>
      <motion.div style={{ y }} className={REFRESH_MOVING_CLASS}>
        {children}
      </motion.div>
    </>
  );
}

export function Refreshable(props: {
  readonly refresh: PageRefresh;
  readonly children: ReactNode;
}) {
  return (
    <GestureProvider>
      <GestureZone className={REFRESH_ZONE_CLASS}>
        <Moving {...props} />
      </GestureZone>
    </GestureProvider>
  );
}
