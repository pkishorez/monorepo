import { useTransform } from 'motion/react';
import { useEffect, useState } from 'react';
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

/** The room the page keeps from the safe area's edges under `stage`, in px. */
const GAP = 8;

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
  y: 0,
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

/**
 * The screen's height and its safe area's insets at the top and bottom,
 * read from a probe padded by `env(safe-area-inset-*)`, and again as the
 * screen turns or resizes. Zero for the insets outside a phone's app.
 */
function useSafeBand(): {
  readonly height: number;
  readonly top: number;
  readonly bottom: number;
} {
  const [band, setBand] = useState({ height: 0, top: 0, bottom: 0 });
  useEffect(() => {
    const probe = document.createElement('div');
    probe.style.cssText =
      'position:fixed;visibility:hidden;pointer-events:none;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)';
    document.body.appendChild(probe);
    const read = () => {
      const style = getComputedStyle(probe);
      setBand({
        height: window.innerHeight,
        top: parseFloat(style.paddingTop) || 0,
        bottom: parseFloat(style.paddingBottom) || 0,
      });
    };
    read();
    window.addEventListener('resize', read);
    return () => {
      window.removeEventListener('resize', read);
      probe.remove();
    };
  }, []);
  return band;
}

/**
 * The page's motion, for each effect. Nothing under `overlay`. Under
 * `stage` the page, all the way open, stands inside the safe area with
 * `GAP` to spare, clear of a phone's status bar and home indicator,
 * shrinking further than `SHRINK` where it must.
 */
export function usePageMotion(
  effect: SidebarEffect,
  x: MotionValue<number>,
  progress: MotionValue<number>,
  travel: number,
): MotionStyle {
  const { height, top, bottom } = useSafeBand();
  const fits =
    height > 0 ? (height - top - bottom - 2 * GAP) / height : 1 - SHRINK;
  const smallest = Math.min(1 - SHRINK, fits);
  const along = useTransform(x, (at) => at + travel);
  const off = useTransform(progress, (p) => p * travel);
  const shrink = useTransform(progress, (p) => 1 - p * (1 - smallest));
  const centre = useTransform(progress, (p) => (p * (top - bottom)) / 2);
  const corner = useTransform(progress, [0, 1], [0, CORNER]);
  const turn = useTransform(progress, [0, 1], [0, TURN]);
  const depth = useTransform(progress, (p) => (p > 0 ? PERSPECTIVE : 0));
  const motion: Record<SidebarEffect, MotionStyle> = {
    overlay: {},
    push: { x: along },
    stage: {
      x: off,
      y: centre,
      scale: shrink,
      rotateY: turn,
      originX: 0,
      transformPerspective: depth,
      borderRadius: corner,
    },
  };
  return { ...STILL, ...motion[effect] };
}
