import {
  type AnimationPlaybackControls,
  animate,
  type MotionValue,
  useMotionValue,
} from 'motion/react';
import { useEffect, useRef } from 'react';
import { useGesture } from '../shared/gesture/index.ts';
import { type SwipeRelease, tension, useSwipe } from '../shared/swipe/index.ts';

export type BackSwipeOptions = {
  /** Whether a Swipe takes the screen back: true by default. Off on the first screen, and while a sheet is over it. */
  readonly enabled?: boolean;
  /** The screen's width in px, how far it travels to leave: the viewport's by default, read as fingers take it. */
  readonly width?: number;
  /** The screen has left: pop it here. Called once, after the spring that takes it off. */
  readonly onBack: () => void;
};

export type BackSwipe = {
  /** The screen's translateX in px: 0 at rest, `width` gone; pulled left of 0, at most PULL px with tension. */
  readonly x: MotionValue<number>;
  /** How far it has gone, 0 at rest to 1 gone, clamped: for the screen below, its parallax and dim. */
  readonly progress: MotionValue<number>;
  /** Whether fingers are moving it now. */
  readonly dragging: boolean;
  /** Takes the screen off from where it is, then calls `onBack`: for a back button or the system's back. */
  readonly back: () => void;
  /** Puts it at rest at once, as after the screen under it became the top one. */
  readonly reset: () => void;
};

/** How far, in px, it may be pulled left of rest. */
const PULL = 16;
/** Of the width its momentum must carry it to leave. */
const COMMIT = 0.5;
/** Px/s toward the right that make it leave from anywhere. */
const FLICK = 500;
/** Px/s back toward rest that keep it, wherever it is. */
const RETURNING = -100;
/** Px the finger may come back from the furthest point it reached. */
const REVERSAL = 10;
/** The seconds of momentum a release carries. */
const PROJECTION = 0.15;

const LEAVE_SPRING = {
  type: 'spring',
  visualDuration: 0.28,
  bounce: 0,
} as const;
const STAY_SPRING = { type: 'spring', visualDuration: 0.2, bounce: 0 } as const;

/** Whether a release at `from` px, as `at` says, takes a `width` px screen back. */
export const leaves = (from: number, at: SwipeRelease, width: number) =>
  (from + at.velocity * PROJECTION >= width * COMMIT || at.velocity >= FLICK) &&
  at.velocity > RETURNING &&
  at.furthest - at.offset <= REVERSAL;

const reduced = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

/**
 * The Back Swipe: a one-finger Swipe right, from anywhere on a stacked
 * screen, that drags it 1:1 off to the right and lets the screen below show.
 * Let go, it leaves when its momentum would carry it past half the width or
 * it is flicked, unless it was moving back or the finger came back from the
 * furthest point it reached; it then springs off, seeded with the release's
 * velocity, and calls `onBack`. Otherwise it springs back. Fingers take it
 * mid-spring from where it is. While enabled it keeps the left edge from the
 * browser's own back swipe, and the click under a release that moved it.
 */
export function useBackSwipe(options: BackSwipeOptions): BackSwipe {
  const { enabled = true } = options;
  const x = useMotionValue(0);
  const width = useRef(options.width ?? 0);
  const progress = useMotionValue(0);
  useEffect(
    () =>
      x.on('change', (at) =>
        progress.set(
          width.current > 0 ? Math.min(Math.max(at / width.current, 0), 1) : 0,
        ),
      ),
    [x, progress],
  );
  const latest = useRef(options);
  latest.current = options;
  const animation = useRef<AnimationPlaybackControls | undefined>(undefined);
  const base = useRef(0);
  const tracking = useRef(false);
  const moved = useRef(false);

  const measure = () => {
    width.current = latest.current.width ?? innerWidth;
    return width.current;
  };

  const leave = (velocity = 0) => {
    animation.current?.stop();
    const gone = measure();
    const done = () => {
      animation.current = undefined;
      x.jump(gone);
      latest.current.onBack();
    };
    if (reduced()) {
      x.jump(gone);
      return done();
    }
    animation.current = animate(x, gone, {
      ...LEAVE_SPRING,
      velocity,
      onComplete: done,
    });
  };

  const stay = (velocity = 0) => {
    animation.current?.stop();
    if (reduced()) return x.jump(0);
    animation.current = animate(x, 0, {
      ...STAY_SPRING,
      velocity,
      onComplete: () => x.jump(0),
    });
  };

  const decide = (at?: SwipeRelease) => {
    if (!tracking.current) return;
    tracking.current = false;
    if (at === undefined) return stay();
    const from = base.current + at.offset;
    if (leaves(from, at, width.current)) leave(at.velocity);
    else stay(at.velocity);
  };

  const swipe = useSwipe({
    enabled,
    direction: 'right',
    fingers: 1,
    commit: { velocity: FLICK },
    reversal: REVERSAL,
    onStart: () => {
      animation.current?.stop();
      measure();
      base.current = Math.max(x.get(), 0);
      tracking.current = true;
      moved.current = true;
    },
    onCommit: decide,
    onCancel: (_reason, at) => decide(at),
  });

  useGesture({
    enabled,
    guardsEdge: 'left',
    onStart: () => {
      moved.current = false;
    },
    onEnd: (_pointers, end) => {
      if (moved.current) end.preventClick();
      moved.current = false;
    },
  });

  useEffect(
    () =>
      swipe.along.on('change', (along) => {
        if (!tracking.current) return;
        const at = base.current + along;
        x.set(at >= 0 ? at : tension(at, PULL));
      }),
    [swipe.along, x],
  );

  useEffect(() => () => animation.current?.stop(), []);

  return {
    x,
    progress,
    dragging: swipe.state === 'tracking',
    back: () => leave(),
    reset: () => {
      animation.current?.stop();
      x.jump(0);
    },
  };
}
