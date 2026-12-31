import type { Touch } from '@kestack/kabuki/fake/types';
import { isStill, share, sinking } from './motion.ts';

export const DOWN = 130;
const UP = 520;
const SINKS = { most: 0.07, pixels: 7 };

const springing = (passed: number) =>
  Math.exp(-passed / 90) * Math.cos(passed / 59);

const sinkerOf = ({ act, element }: Touch) => {
  if (act === 'Type') return undefined;
  const { width } = element.getBoundingClientRect();
  const scale = 1 - Math.min(SINKS.most, SINKS.pixels / Math.max(width, 1));
  const sinker = element.animate?.([{ scale: '1' }, { scale: `${scale}` }], {
    duration: 1_000,
    fill: 'both',
  });
  sinker?.pause();
  return sinker;
};

export const makePress = () => {
  let pressed:
    | {
        readonly at: number;
        readonly sinker: Animation | undefined;
        up?: { readonly at: number; readonly from: number };
      }
    | undefined;
  const lifted = () => {
    pressed?.sinker?.cancel();
    pressed = undefined;
  };
  const depthAt = (now: number): number => {
    if (pressed === undefined) return 0;
    const { at, up } = pressed;
    if (up === undefined) return sinking(share(now - at, DOWN));
    return now - up.at < UP ? up.from * springing(now - up.at) : 0;
  };
  return {
    goesDown: (touch: Touch, now: number) => {
      lifted();
      if (isStill()) return;
      pressed = { at: now, sinker: sinkerOf(touch) };
    },
    goesUp: (now: number) => {
      if (pressed !== undefined && pressed.up === undefined)
        pressed.up = { at: now, from: depthAt(now) };
    },
    draw: (now: number): number => {
      const depth = depthAt(now);
      if (pressed?.sinker) pressed.sinker.currentTime = 1_000 * depth;
      if (pressed?.up !== undefined && depth === 0) lifted();
      return depth;
    },
    lifted,
  };
};
