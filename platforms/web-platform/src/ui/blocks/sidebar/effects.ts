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
 * - `reveal`: the drawer waits under the page, which slides right off it.
 * - `scale`: as `reveal`, and the page shrinks back into a card as the
 *   drawer drifts in from a little to its left.
 * - `door`: the page swings open on its right edge, like a door, off the
 *   drawer behind it.
 * - `stage`: the drawer is the room the page stands in: the page shrinks
 *   into a card and turns a little away in depth as it moves aside, while
 *   the drawer fades and settles in behind it.
 */
export type SidebarEffect =
  | 'overlay'
  | 'push'
  | 'reveal'
  | 'scale'
  | 'door'
  | 'stage';

/** Whether the drawer sits under the page, which moves off it. */
export const isUnder = (effect: SidebarEffect): boolean =>
  effect === 'reveal' ||
  effect === 'scale' ||
  effect === 'door' ||
  effect === 'stage';

/** How far left of its place a drawer under the page starts, as a share of its width, under `scale` and `door`. */
const DRIFT = 0.3;

/** How much smaller the page gets under `scale`, all the way open. */
const SHRINK = 0.1;

/** The page's corners, all the way open, in px. */
const CORNER = 24;

/** How far the page turns under `door`, all the way open, in degrees. */
const SWING = 28;

/** How far the page moves under `door`, as a share of the drawer's width: less than all, as it turns away too. */
const DOOR_SHIFT = 0.55;

/** The depth `door` turns in, in px: smaller is steeper. */
const PERSPECTIVE = 1100;

/** How much smaller the page gets under `stage`, all the way open. */
const STAGE_SHRINK = 0.16;

/** How far the page turns away under `stage`, all the way open, in degrees. */
const STAGE_TURN = 8;

/** The page's corners under `stage`, all the way open, in px: a phone's own. */
const STAGE_CORNER = 32;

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
 * The drawer's motion: where it is, and for `scale` and `door` how near
 * its place it has drifted. `x` is `useSidebar`'s, past open by its
 * stretch; `travel` is the drawer's width in px.
 */
export function useDrawerMotion(
  effect: SidebarEffect,
  x: MotionValue<number>,
  progress: MotionValue<number>,
  travel: number,
): MotionStyle {
  const drift = useTransform(progress, (p) => -(1 - p) * travel * DRIFT);
  const settle = useTransform(progress, [0, 1], [0.96, 1]);
  const fade = useTransform(progress, [0, 0.6, 1], [0, 0.7, 1]);
  return { ...STILL, ...drawerMotion() };
  function drawerMotion(): MotionStyle {
    switch (effect) {
      case 'overlay':
      case 'push':
        return { x };
      case 'reveal':
        return { x: 0 };
      case 'scale':
      case 'door':
        return { x: drift, scale: settle };
      case 'stage':
        return { x: drift, scale: settle, opacity: fade, originX: 0 };
    }
  }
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
  const doorX = useTransform(progress, (p) => p * travel * DOOR_SHIFT);
  const swing = useTransform(progress, [0, 1], [0, -SWING]);
  const stageShrink = useTransform(progress, [0, 1], [1, 1 - STAGE_SHRINK]);
  const turn = useTransform(progress, [0, 1], [0, -STAGE_TURN]);
  const stageCorner = useTransform(progress, [0, 1], [0, STAGE_CORNER]);
  return { ...STILL, ...pageMotion() };
  function pageMotion(): MotionStyle {
    switch (effect) {
      case 'overlay':
        return {};
      case 'push':
        return { x: along };
      case 'reveal':
        return { x: off };
      case 'scale':
        return {
          x: off,
          scale: shrink,
          originX: 0,
          borderRadius: corner,
        };
      case 'door':
        return {
          x: doorX,
          rotateY: swing,
          originX: 1,
          transformPerspective: PERSPECTIVE,
          borderRadius: corner,
        };
      case 'stage':
        return {
          x: off,
          scale: stageShrink,
          rotateY: turn,
          originX: 0,
          transformPerspective: PERSPECTIVE,
          borderRadius: stageCorner,
        };
    }
  }
}
