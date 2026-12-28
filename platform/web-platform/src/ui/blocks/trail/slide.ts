import { useEffect, useLayoutEffect, useRef } from 'react';
import { animate, useMotionValue } from 'motion/react';
import { still } from '../../components/shared/index.ts';
import { SPRING } from '../../foundations/index.ts';

export const COMES = { duration: 0.2, ease: 'easeOut' } as const;
export const LEAVES = { duration: 0.15, ease: 'easeOut' } as const;

export function useDrawn() {
  const isDrawn = useRef(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      isDrawn.current = true;
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  return isDrawn;
}

export function useSlide(
  to: number | undefined,
  isMeasured: boolean,
  before = 0,
) {
  const value = useMotionValue(to ?? before);
  const isDrawn = useDrawn();
  const isPlaced = useRef(false);
  useLayoutEffect(() => {
    if (!isMeasured || to === undefined) return;
    const isFirst = !isPlaced.current;
    isPlaced.current = true;
    if (isFirst || !isDrawn.current || still()) {
      value.jump(to);
      return;
    }
    const going = animate(value, to, SPRING);
    return () => going.stop();
  }, [value, to, isMeasured, isDrawn]);
  return value;
}
