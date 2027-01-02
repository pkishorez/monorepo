import { animate } from 'motion/react';
import { SPRING, isMotionReduced } from '../../../foundations/index.ts';

const GLIDE = { ...SPRING, visualDuration: 0.3, restDelta: 0.5 } as const;

export interface Glide {
  readonly left: () => number;
  readonly start: (left: number) => void;
  readonly stop: () => void;
}

export const makeGlide = (onMove: () => void): Glide => {
  let left = 0;
  let speed = 0;
  let seenAt = 0;
  let going: { readonly stop: () => void } | null = null;
  const stop = () => {
    going?.stop();
    going = null;
    left = 0;
    speed = 0;
  };
  return {
    left: () => left,
    stop,
    start: (from) => {
      const velocity = speed;
      stop();
      if (Math.abs(from) < 1 || isMotionReduced()) return;
      left = from;
      speed = velocity;
      seenAt = performance.now();
      going = animate(from, 0, {
        ...GLIDE,
        velocity,
        onUpdate: (now) => {
          const at = performance.now();
          if (at > seenAt) speed = ((now - left) / (at - seenAt)) * 1000;
          seenAt = at;
          left = now;
          onMove();
        },
        onComplete: () => {
          stop();
          onMove();
        },
      });
    },
  };
};
