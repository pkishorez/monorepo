import { animate } from 'motion';
import { isSameSight, type Sight, stopBetween } from '../story/index.ts';
import { between, type Shot } from './shot.ts';

const SLOWEST = 0.4;
const REST = 0.5;

const glide = (share: number) => share ** 3 * (share * (6 * share - 15) + 10);

const secondsFor = (from: Shot, to: Shot) =>
  1.4 + Math.min(SLOWEST, Math.abs(Math.log(to.width / from.width)) * 0.26);

export const createCamera = (show: (shot: Shot) => void) => {
  let sight: Sight | undefined;
  let shot: Shot | undefined;
  let stop = () => {};

  const put = (next: Shot) => {
    shot = next;
    show(next);
  };
  const go = (from: Shot, to: Shot, onComplete: () => void) => {
    const moving = animate(0, 1, {
      duration: secondsFor(from, to),
      ease: glide,
      onUpdate: (share) => put(between(from, to, share)),
      onComplete,
    });
    stop = () => moving.stop();
  };

  return {
    cut: (to: Sight, frame: (sight: Sight) => Shot) => {
      stop();
      sight = to;
      put(frame(to));
    },
    move: (to: Sight, frame: (sight: Sight) => Shot) => {
      stop();
      const from = sight;
      sight = to;
      if (!from || !shot) return put(frame(to));
      if (isSameSight(from, to)) return go(shot, frame(to), () => {});
      const via = stopBetween(from, to);
      if (!via) return go(shot, frame(to), () => {});
      go(shot, frame(via), () => {
        const waiting = setTimeout(
          () => shot && go(shot, frame(to), () => {}),
          REST * 1000,
        );
        stop = () => clearTimeout(waiting);
      });
    },
    stop: () => stop(),
  };
};
