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
 * - `zoom`: as if the eye steps back: the page shrinks away to the right
 *   as the drawer settles into place from a little larger.
 * - `tilt`: as `zoom`, and the page turns away in depth on its left edge.
 *
 * Under every effect but `overlay`, the drawer and all around the page are
 * one surface, with no shadow or border between them.
 */
export type SidebarEffect = 'overlay' | 'push' | 'zoom' | 'tilt';

/** Whether the drawer sits under the page, which moves off it. */
export const isUnder = (effect: SidebarEffect): boolean =>
  effect === 'zoom' || effect === 'tilt';

/** How much larger the drawer starts under `zoom` and `tilt`. */
const GROW = 0.08;

/** How far left of its place that drawer starts, as a share of its width. */
const DRIFT = 0.15;

/** How much smaller the page gets under `zoom` and `tilt`, all the way open. */
const SHRINK = 0.14;

/** The page's corners under `zoom` and `tilt`, all the way open, in px. */
const CORNER = 28;

/** How far the page turns under `tilt`, all the way open, in degrees. */
const TURN = 18;

/** The depth `tilt` turns in, in px: smaller is steeper. */
const PERSPECTIVE = 900;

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
 * The drawer's motion: where it is, and under `zoom` and `tilt` how near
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
  const under = { x: drift, scale: settle, opacity: fade, originX: 0 };
  const motion: Record<SidebarEffect, MotionStyle> = {
    overlay: { x },
    push: { x },
    zoom: under,
    tilt: under,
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
  const away = { x: off, scale: shrink, originX: 0, borderRadius: corner };
  const motion: Record<SidebarEffect, MotionStyle> = {
    overlay: {},
    push: { x: along },
    zoom: away,
    tilt: { ...away, rotateY: turn, transformPerspective: PERSPECTIVE },
  };
  return { ...STILL, ...motion[effect] };
}
