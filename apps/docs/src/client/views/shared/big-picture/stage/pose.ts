import { animate } from 'motion';
import type { Placed } from '../story/index.ts';

type Shares = ReadonlyMap<Placed, number>;

interface Look {
  readonly at: readonly Placed[];
  readonly share: number;
}

export interface Pose {
  readonly grown: Shares;
  readonly seen: Shares;
  readonly looks: readonly Look[];
  readonly whole: number;
}

const SECONDS = 1.4;
const SLOW_FAST_SLOW = [0.74, 0, 0.2, 1] as const;

const between = (from: Shares, to: Shares, share: number): Shares =>
  new Map(
    [...new Set([...from.keys(), ...to.keys()])].map((one) => {
      const start = from.get(one) ?? 0;
      return [one, start + ((to.get(one) ?? 0) - start) * share];
    }),
  );

const poseBetween = (from: Pose, to: Pose, share: number): Pose => ({
  grown: between(from.grown, to.grown, share),
  seen: between(from.seen, to.seen, share),
  looks: [
    ...from.looks.map((one) => ({ ...one, share: one.share * (1 - share) })),
    ...to.looks.map((one) => ({ ...one, share: one.share * share })),
  ],
  whole: from.whole + (to.whole - from.whole) * share,
});

export const createMover = (show: (pose: Pose) => void) => {
  let pose: Pose | undefined;
  let stop = () => {};
  const put = (next: Pose) => {
    pose = next;
    show(next);
  };
  return {
    cut: (to: Pose) => {
      stop();
      put(to);
    },
    move: (to: Pose) => {
      stop();
      const from = pose;
      if (!from) return put(to);
      const moving = animate(0, 1, {
        duration: SECONDS,
        ease: SLOW_FAST_SLOW,
        onUpdate: (share) => put(poseBetween(from, to, share)),
        onComplete: () => put(to),
      });
      stop = () => moving.stop();
    },
    stop: () => stop(),
  };
};
