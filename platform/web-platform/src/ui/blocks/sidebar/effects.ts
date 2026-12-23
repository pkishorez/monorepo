import { useTransform } from 'motion/react';
import { useEffect, useState } from 'react';
import type { MotionStyle, MotionValue } from 'motion/react';

/**
 * How a phone's drawer comes into view, and what the page does as it does.
 *
 * `overlay` slides the drawer over the page, which dims; `push` slides the
 * two right together; `stage` steps the page back and turns it a little in
 * depth, while the drawer settles from a touch larger. Under all but
 * `overlay`, the drawer and all around the page are one surface.
 */
export type SidebarEffect = 'overlay' | 'push' | 'stage';

export const isUnder = (effect: SidebarEffect): boolean => effect === 'stage';

const STAGE_DRAWER_GROWTH = 0.04;

const STAGE_DRAWER_DRIFT = 0.08;

const STAGE_PAGE_SHRINK = 0.08;

const STAGE_SAFE_GAP_PX = 8;

const STAGE_CORNER_PX = 24;

const STAGE_TURN_DEG = 8;

const STAGE_PERSPECTIVE_PX = 1400;

const AT_REST = {
  x: 0,
  y: 0,
  scale: 1,
  rotateY: 0,
  opacity: 1,
  originX: 0.5,
  borderRadius: 0,
} as const satisfies MotionStyle;

export function useDrawerMotion(
  effect: SidebarEffect,
  x: MotionValue<number>,
  progress: MotionValue<number>,
  travel: number,
): MotionStyle {
  const drift = useTransform(
    progress,
    (p) => -(1 - p) * travel * STAGE_DRAWER_DRIFT,
  );
  const settle = useTransform(progress, [0, 1], [1 + STAGE_DRAWER_GROWTH, 1]);
  const fade = useTransform(progress, [0, 0.7, 1], [0, 0.85, 1]);
  const motion: Record<SidebarEffect, MotionStyle> = {
    overlay: { x },
    push: { x },
    stage: { x: drift, scale: settle, opacity: fade, originX: 0 },
  };
  return { ...AT_REST, ...motion[effect] };
}

function useScreenAndSafeInsets(): {
  readonly height: number;
  readonly top: number;
  readonly bottom: number;
} {
  const [band, setBand] = useState({ height: 0, top: 0, bottom: 0 });
  useEffect(() => {
    const probe = document.createElement('div');
    probe.style.cssText =
      'position:fixed;visibility:hidden;pointer-events:none;padding-top:var(--safe-top,env(safe-area-inset-top));padding-bottom:var(--safe-bottom,env(safe-area-inset-bottom))';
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

export function usePageMotion(
  effect: SidebarEffect,
  x: MotionValue<number>,
  progress: MotionValue<number>,
  travel: number,
): MotionStyle {
  const { height, top, bottom } = useScreenAndSafeInsets();
  const fits =
    height > 0
      ? (height - top - bottom - 2 * STAGE_SAFE_GAP_PX) / height
      : 1 - STAGE_PAGE_SHRINK;
  const smallest = Math.min(1 - STAGE_PAGE_SHRINK, fits);
  const along = useTransform(x, (at) => at + travel);
  const off = useTransform(progress, (p) => p * travel);
  const shrink = useTransform(progress, (p) => 1 - p * (1 - smallest));
  const centre = useTransform(progress, (p) => (p * (top - bottom)) / 2);
  const corner = useTransform(progress, [0, 1], [0, STAGE_CORNER_PX]);
  const turn = useTransform(progress, [0, 1], [0, STAGE_TURN_DEG]);
  const depth = useTransform(progress, (p) =>
    p > 0 ? STAGE_PERSPECTIVE_PX : 0,
  );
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
  return { ...AT_REST, ...motion[effect] };
}
