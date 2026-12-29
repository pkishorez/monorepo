import { Trash2 } from 'lucide-react';
import { cn, feedback } from '../../foundations/index.ts';
import { GestureZone, useSwipe } from '@kestack/use-gesture';
import {
  animate,
  motion,
  useMotionTemplate,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
} from 'motion/react';
import {
  type ReactNode,
  type RefObject,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

const COMMIT_SHARE_OF_WIDTH = 0.4;
const FLICK_PX_PER_S = 650;

const SPRING_HOME = {
  type: 'spring',
  visualDuration: 0.3,
  bounce: 0.15,
} as const;
const SPRING_BACK = {
  type: 'spring',
  visualDuration: 0.3,
  bounce: 0,
} as const;
const SPRING_OUT = {
  type: 'spring',
  visualDuration: 0.22,
  bounce: 0,
  restDelta: 2,
  restSpeed: 200,
} as const;
const CLOSE_GAP = { duration: 0.24, ease: [0.65, 0, 0.35, 1] } as const;
const CLOSE_GAP_AFTER_MS = 90;
const POP = { type: 'spring', duration: 0.3, bounce: 0.4 } as const;

const BEHIND_CLASS =
  'absolute inset-0 flex items-center gap-2 text-sm font-medium';

const WAITING_CLASS = {
  destructive: 'bg-destructive/10 text-destructive',
  quiet: 'bg-muted/60 text-muted-foreground',
};

const FILLED_CLASS = {
  destructive: 'bg-destructive text-background',
  quiet: 'bg-foreground text-background',
};

const reducedMotionNow = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

export type SwipeRowProps = {
  /**
   * Runs once the row has slid out and its gap has closed.
   *
   * The row stays gone: take it out of the list here. To bring it back, as
   * when what it did was refused, draw it with a new `key`.
   */
  readonly onSwipe: () => void;
  /**
   * Whether it springs back to rest after `onSwipe`, for what is not a
   * delete, such as marking it: false by default, when it slides out.
   */
  readonly returns?: boolean;
  /** Which way the finger goes: left by default. */
  readonly direction?: 'left' | 'right';
  /** What shows behind the row as it goes: a trash can and "Delete" by default. */
  readonly label?: ReactNode;
  /** `destructive`, red, by default, or `quiet`, for what is easily undone. */
  readonly tone?: 'destructive' | 'quiet';
  /** Whether one finger swipes it: true by default. */
  readonly enabled?: boolean;
  /** For the row's shape, such as its corners. */
  readonly className?: string;
  readonly children: ReactNode;
};

/**
 * A row that one finger swipes aside.
 *
 * What is behind it fills with color as the finger goes, and the fill meets
 * the row where letting go will act: at 40% of its width. There it pops, and
 * the phone taps. A fast flick acts sooner. Let go, the row slides out, its
 * gap closes and `onSwipe` is called. Swipes the other way, and up and down,
 * are left to what is around it. A mouse never swipes it.
 */
export function SwipeRow(props: SwipeRowProps) {
  const zone = useRef<HTMLDivElement>(null);
  return (
    <GestureZone
      ref={zone}
      className={cn(
        'relative overflow-hidden rounded-control bg-background',
        props.className,
      )}
    >
      <Swiped {...props} zone={zone} />
    </GestureZone>
  );
}

function Swiped(
  props: SwipeRowProps & {
    readonly zone: RefObject<HTMLDivElement | null>;
  },
) {
  const { direction = 'left', tone = 'destructive', enabled = true } = props;
  const sign = direction === 'left' ? -1 : 1;
  const x = useMotionValue(0);
  const reduced = useReducedMotion() === true;
  const [armed, setArmed] = useState(false);
  const [width, setWidth] = useState(400);
  const reach = width * COMMIT_SHARE_OF_WIDTH;
  const shown = useTransform(x, [0, sign * 24], [0, 1]);
  const grown = useTransform(x, [0, sign * reach], [0.7, 1]);
  const filled = useTransform(x, (moved) => {
    const gone = Math.abs(moved);
    return gone * Math.min(1, gone / reach);
  });
  const open = useMotionTemplate`calc(100% - ${filled}px)`;
  const fromRight = useMotionTemplate`inset(0 0 0 ${open})`;
  const fromLeft = useMotionTemplate`inset(0 ${open} 0 0)`;
  const edge = direction === 'left' ? 1 : 0;
  const corner = useTransform(x, [0, sign * 40], [0, 16]);
  const latest = useRef({ props, sign });
  latest.current = { props, sign };

  useLayoutEffect(() => {
    const element = props.zone.current;
    if (element === null) return;
    const measure = () => setWidth(element.offsetWidth || 400);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [props.zone]);

  const home = () =>
    reducedMotionNow() ? x.jump(0) : void animate(x, 0, SPRING_HOME);
  const back = (velocity: number) => {
    const { props, sign } = latest.current;
    props.onSwipe();
    if (reducedMotionNow()) x.jump(0);
    else void animate(x, 0, { ...SPRING_BACK, velocity: sign * velocity });
  };
  const leave = async (velocity: number) => {
    const { props, sign } = latest.current;
    const element = props.zone.current;
    if (element !== null && !reducedMotionNow()) {
      const out = animate(x, sign * element.offsetWidth, {
        ...SPRING_OUT,
        velocity: sign * velocity,
      });
      await new Promise((go) => setTimeout(go, CLOSE_GAP_AFTER_MS));
      await Promise.all([
        out,
        animate(
          element,
          { height: [element.offsetHeight, 0], opacity: [1, 0] },
          CLOSE_GAP,
        ),
      ]);
    }
    props.onSwipe();
  };
  const swipe = useSwipe({
    enabled,
    direction,
    commit: {
      distance: reach,
      velocity: FLICK_PX_PER_S,
    },
    onCommit: ({ velocity }) =>
      latest.current.props.returns === true
        ? back(velocity)
        : void leave(velocity),
    onCancel: home,
  });

  useMotionValueEvent(swipe.offset, 'change', (offset) =>
    x.set(latest.current.sign * offset),
  );
  useMotionValueEvent(swipe.willCommit, 'change', (will) => {
    setArmed(will);
    if (will) feedback('pass');
    else if (swipe.furthest.get() >= reach && swipe.offset.get() < reach)
      feedback('change');
  });

  const behind = (
    <motion.span
      animate={
        reduced ? {} : { scale: armed ? 1.2 : 1, x: armed ? sign * 10 : 0 }
      }
      transition={POP}
      style={{ originX: edge }}
      className="block"
    >
      <motion.span
        style={reduced ? {} : { scale: grown, originX: edge }}
        className="flex items-center gap-1.5 [&_svg]:size-5"
      >
        {props.label ?? (
          <>
            <Trash2 aria-hidden="true" /> Delete
          </>
        )}
      </motion.span>
    </motion.span>
  );
  const side = direction === 'left' ? 'justify-end pr-5' : 'justify-start pl-5';

  return (
    <>
      <motion.div
        aria-hidden="true"
        style={{ opacity: shown }}
        className={cn(BEHIND_CLASS, side, WAITING_CLASS[tone])}
      >
        {behind}
      </motion.div>
      <motion.div
        aria-hidden="true"
        style={{ clipPath: direction === 'left' ? fromRight : fromLeft }}
        className={cn(BEHIND_CLASS, side, FILLED_CLASS[tone])}
      >
        {behind}
      </motion.div>
      <motion.div
        style={{ x, borderRadius: corner }}
        data-swiping={swipe.state === 'tracking' || undefined}
        className="relative overflow-hidden bg-inherit"
      >
        {props.children}
      </motion.div>
    </>
  );
}
