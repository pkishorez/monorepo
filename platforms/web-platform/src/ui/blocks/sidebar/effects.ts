import { useTransform } from 'motion/react';
import type { MotionStyle, MotionValue } from 'motion/react';

/*
 * How a drawer comes into view on a phone, and what the page does as it
 * does. Each is a map from the drawer's `progress`, 0 shut to 1 open, to
 * transforms on the drawer and on the page: only `transform` and
 * `opacity` move, so nothing is laid out again while a finger drags or a
 * spring settles. The swipe, its springs and catching it mid-flight are
 * use-gesture's `useSidebar`, the same under every one.
 */

/**
 * - `overlay`: the drawer slides in over the page, which dims.
 * - `push`: the drawer and the page slide right together.
 * - `stage`: the page steps back and turns a little away in depth on its
 *   left edge as it moves aside, while the drawer settles into place from
 *   a touch larger.
 *
 * Under every effect but `overlay`, the drawer and all around the page are
 * one surface, with no shadow or border between them.
 */
export type SidebarEffect = 'overlay' | 'push' | 'stage';

/** Whether the drawer sits under the page, which moves off it. */
export const isUnder = (effect: SidebarEffect): boolean => effect === 'stage';

/** How much larger the drawer starts under `stage`. */
const GROW = 0.04;

/** How far left of its place that drawer starts, as a share of its width. */
const DRIFT = 0.08;

/** How much smaller the page gets under `stage`, all the way open. */
const SHRINK = 0.08;

/** The page's corners under `stage`, all the way open, in px. */
const CORNER = 24;

/** How far the page turns under `stage`, all the way open, in degrees. */
const TURN = 8;

/** The depth `stage` turns in, in px: larger is gentler. None while shut, so the page at rest has no transform at all. */
const PERSPECTIVE = 1400;

/**
 * Every property an effect moves, at rest. Each effect's motion starts
 * from this, so when the effect changes, what the last one moved goes back
 * instead of staying where it was left.
 */
const STILL = {
  x: 0,
  scale: 1,
  rotateY: 0,
  opacity: 1,
  originX: 0.5,
  borderRadius: 0,
} as const satisfies MotionStyle;

/**
 * The drawer's motion: where it is, and under `stage` how near
 * its place and size it has settled. `x` is `useSidebar`'s, past open by
 * its stretch; `travel` is the drawer's width in px.
 */
export function useDrawerMotion(
  effect: SidebarEffect,
  x: MotionValue<number>,
  progress: MotionValue<number>,
  travel: number,
): MotionStyle {
  const drift = useTransform(progress, (p) => -(1 - p) * travel * DRIFT);
  const settle = useTransform(progress, [0, 1], [1 + GROW, 1]);
  const fade = useTransform(progress, [0, 0.7, 1], [0, 0.85, 1]);
  const motion: Record<SidebarEffect, MotionStyle> = {
    overlay: { x },
    push: { x },
    stage: { x: drift, scale: settle, opacity: fade, originX: 0 },
  };
  return { ...STILL, ...motion[effect] };
}

/** The page's motion, for each effect. Nothing under `overlay`. */
export function usePageMotion(
  effect: SidebarEffect,
  x: MotionValue<number>,
  progress: MotionValue<number>,
  travel: number,
): MotionStyle {
  const along = useTransform(x, (at) => at + travel);
  const off = useTransform(progress, (p) => p * travel);
  const shrink = useTransform(progress, [0, 1], [1, 1 - SHRINK]);
  const corner = useTransform(progress, [0, 1], [0, CORNER]);
  const turn = useTransform(progress, [0, 1], [0, TURN]);
  const depth = useTransform(progress, (p) => (p > 0 ? PERSPECTIVE : 0));
  const motion: Record<SidebarEffect, MotionStyle> = {
    overlay: {},
    push: { x: along },
    stage: {
      x: off,
      scale: shrink,
      rotateY: turn,
      originX: 0,
      transformPerspective: depth,
      borderRadius: corner,
    },
  };
  return { ...STILL, ...motion[effect] };
}
