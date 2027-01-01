import { animate } from 'motion';
import { type Frame, mixFrames } from './frame.ts';

const SLOW_FAST_SLOW = {
  duration: 1.4,
  ease: [0.74, 0, 0.2, 1],
} as const;
const AT_ONCE = { duration: 0.5, ease: [0.22, 1, 0.36, 1] } as const;

export const createMover = (show: (frame: Frame) => void) => {
  let frame: Frame | undefined;
  let stop = () => {};
  const put = (next: Frame) => {
    frame = next;
    show(next);
  };
  return {
    cut: (to: Frame) => {
      stop();
      put(to);
    },
    move: (to: Frame, isHeld = false) => {
      stop();
      const from = frame;
      if (!from) return put(to);
      const moving = animate(0, 1, {
        ...(isHeld ? AT_ONCE : SLOW_FAST_SLOW),
        onUpdate: (share) => put(mixFrames(from, to, share)),
        onComplete: () => put(to),
      });
      stop = () => moving.stop();
    },
    stop: () => stop(),
  };
};
