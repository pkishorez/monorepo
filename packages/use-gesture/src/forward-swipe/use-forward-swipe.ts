import {
  type AnimationPlaybackControls,
  animate,
  type MotionValue,
  useMotionValue,
} from 'motion/react';
import { useEffect, useRef } from 'react';
import { useGesture } from '../shared/gesture/index.ts';
import { type SwipeRelease, useSwipe } from '../shared/swipe/index.ts';

/** How far the screen ahead had come in, in px, and how fast, in px/s toward the left, as it was let go. */
export type ForwardSwipeCome = {
  readonly from: number;
  readonly velocity: number;
};

export type ForwardSwipeOptions = {
  /** Whether a Swipe brings the screen ahead back: true by default. Off when there is none, and while a sheet is over the screen. */
  readonly enabled?: boolean;
  /**
   * The screen's width in px, how far the one ahead travels to come in:
   * the viewport's by default, read as fingers take it. A function is
   * read then too, for a screen narrower than the viewport.
   */
  readonly width?: number | (() => number);
  /**
   * The screen ahead was let go past the point of coming: go forward to
   * it here. Called at once, with `in` left where it was, as the caller
   * draws the rest of its way in.
   */
  readonly onForward: (come: ForwardSwipeCome) => void;
  /** Fingers took the screen: stop anything else that moves it. */
  readonly onTake?: () => void;
};

export type ForwardSwipe = {
  /** How far the screen ahead has come in from the right edge, in px: 0 away, `width` all the way in. */
  readonly in: MotionValue<number>;
  /** How far it has come, 0 to 1: for the screen it covers, its parallax and dim. */
  readonly progress: MotionValue<number>;
  /** Whether fingers are moving it now. */
  readonly dragging: boolean;
  /** Puts it away at once, as after it became the top screen. */
  readonly reset: () => void;
};

/** Of the width its momentum must carry it to come. */
const COMMIT = 0.5;
/** Px/s toward the left that bring it from anywhere. */
const FLICK = 500;
/** Px/s back toward the right that send it away, wherever it is. */
const RETURNING = -100;
/** Px the finger may come back from the furthest point it reached. */
const REVERSAL = 10;
/** The seconds of momentum a release carries. */
const PROJECTION = 0.15;

const AWAY_SPRING = {
  type: 'spring',
  visualDuration: 0.2,
  bounce: 0,
} as const;

/** Whether a release with the screen `from` px in, as `at` says, brings a `width` px screen in. */
export const comes = (from: number, at: SwipeRelease, width: number) =>
  (from + at.velocity * PROJECTION >= width * COMMIT || at.velocity >= FLICK) &&
  at.velocity > RETURNING &&
  at.furthest - at.offset <= REVERSAL;

const reduced = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

/**
 * The Forward Swipe, the Back Swipe the other way: a one-finger Swipe left,
 * from anywhere on a stacked screen, that draws the screen just gone back
 * from in from the right edge 1:1. Let go, it comes when its momentum
 * would carry it past half the width or it is flicked, unless it was
 * moving back or the finger came back from the furthest point it reached:
 * `onForward` runs at once, and the caller takes it the rest of the way.
 * Otherwise it springs away. While enabled it keeps the right edge from
 * the browser's own forward swipe.
 */
export function useForwardSwipe(options: ForwardSwipeOptions): ForwardSwipe {
  const { enabled = true } = options;
  const come = useMotionValue(0);
  const progress = useMotionValue(0);
  const width = useRef(typeof options.width === 'number' ? options.width : 0);
  useEffect(
    () =>
      come.on('change', (at) =>
        progress.set(
          width.current > 0 ? Math.min(Math.max(at / width.current, 0), 1) : 0,
        ),
      ),
    [come, progress],
  );
  const latest = useRef(options);
  latest.current = options;
  const animation = useRef<AnimationPlaybackControls | undefined>(undefined);
  const base = useRef(0);
  const tracking = useRef(false);
  const moved = useRef(false);

  const measure = () => {
    const given = latest.current.width;
    width.current =
      (typeof given === 'function' ? given() : given) || innerWidth;
    return width.current;
  };

  const away = (velocity = 0) => {
    animation.current?.stop();
    if (reduced()) return come.jump(0);
    animation.current = animate(come, 0, {
      ...AWAY_SPRING,
      velocity: -velocity,
      onComplete: () => come.jump(0),
    });
  };

  const decide = (at?: SwipeRelease) => {
    if (!tracking.current) return;
    tracking.current = false;
    if (at === undefined) return away();
    const from = Math.min(base.current + at.offset, width.current);
    if (comes(from, at, width.current))
      latest.current.onForward({ from, velocity: at.velocity });
    else away(at.velocity);
  };

  const swipe = useSwipe({
    enabled,
    direction: 'left',
    fingers: 1,
    commit: { velocity: FLICK },
    reversal: REVERSAL,
    onStart: () => {
      animation.current?.stop();
      latest.current.onTake?.();
      measure();
      base.current = Math.max(come.get(), 0);
      tracking.current = true;
      moved.current = true;
    },
    onCommit: decide,
    onCancel: (_reason, at) => decide(at),
  });

  useGesture({
    enabled,
    guardsEdge: 'right',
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
        come.set(Math.min(Math.max(at, 0), width.current));
      }),
    [swipe.along, come],
  );

  useEffect(() => () => animation.current?.stop(), []);

  return {
    in: come,
    progress,
    dragging: swipe.state === 'tracking',
    reset: () => {
      animation.current?.stop();
      come.jump(0);
    },
  };
}
