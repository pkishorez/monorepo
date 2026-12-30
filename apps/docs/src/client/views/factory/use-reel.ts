import { type RefObject, useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { type MotionValue, useMotionValue } from 'motion/react';
import type { Reel } from './reel.ts';
import { LAST, STARTS, WORLD } from './scenes.ts';

const CLOSE = 0.0004;
const SOFT = 0.085;
const TOUCH = 0.09;
const CALM = 30;
const GAP = 6;
const EDGE = 30;

const longOf = (host: HTMLElement | null) =>
  Math.max(
    1,
    document.documentElement.scrollHeight - (host?.offsetHeight ?? innerHeight),
  );

export const useReel = (
  still: boolean,
  labels: RefObject<HTMLElement | null>,
): {
  readonly host: RefObject<HTMLDivElement | null>;
  readonly time: MotionValue<number>;
  readonly go: (scene: number) => void;
  readonly isNight: boolean | undefined;
} => {
  const host = useRef<HTMLDivElement>(null);
  const time = useMotionValue(0);
  const smooth = useRef<Lenis | null>(null);
  const [isNight, setIsNight] = useState<boolean>();

  useEffect(() => {
    let reel: Reel | undefined;
    let closed = false;
    let frame = 0;
    let last = performance.now();
    let drawn = -1;
    let drawnAt = 0;
    let busy = 0;

    const lenis = still ? null : new Lenis({ lerp: SOFT, autoRaf: false });
    smooth.current = lenis;
    const late = matchMedia('(pointer: coarse)').matches ? TOUCH : 0;

    const place = ({ homes }: Reel) => {
      const tall = host.current?.offsetHeight ?? innerHeight;
      const kept: { left: number; top: number; half: number }[] = [];
      homes()
        .map(([x, y], i) => ({ x, y, label: labels.current?.children[i] }))
        .toSorted((a, b) => b.y - a.y)
        .forEach(({ x, y, label }) => {
          if (!(label instanceof HTMLElement)) return;
          const half = label.offsetWidth / 2;
          const high = label.offsetHeight + GAP;
          const left = Math.min(
            innerWidth - half - EDGE,
            Math.max(half + GAP, x * innerWidth),
          );
          let top = y * tall;
          for (const one of kept)
            if (
              Math.abs(one.left - left) < one.half + half + GAP &&
              Math.abs(one.top - top) < high
            )
              top = one.top - high;
          kept.push({ left, top, half });
          label.style.transform = `translate(${left}px, ${top}px) translate(-50%, -100%)`;
        });
    };
    const target = () => {
      const top = lenis?.scroll ?? scrollY;
      const t = Math.min(
        LAST,
        Math.max(0, (top / longOf(host.current)) * LAST),
      );
      return still ? Math.round(t) : t;
    };
    const tick = (at: number) => {
      frame = requestAnimationFrame(tick);
      lenis?.raf(at);
      const past = at - last;
      last = at;
      const seconds = Math.min(0.1, past / 1000);
      const to = target();
      const now = time.get();
      const share = still || late === 0 ? 1 : 1 - Math.exp(-seconds / late);
      const next = Math.abs(to - now) < CLOSE ? to : now + (to - now) * share;
      time.set(next);
      if (!reel) return;
      const isBusy =
        next !== drawn || reel.isTurning() || (!still && next > STARTS);
      setIsNight(reel.isNight());
      if (still && !isBusy) return;
      if (!isBusy && at - drawnAt < CALM) {
        busy = 0;
        return;
      }
      reel.draw(next, Math.min(0.1, (at - drawnAt) / 1000));
      drawn = next;
      drawnAt = at;
      busy = isBusy ? busy + 1 : 0;
      if (busy > 3) reel.pace(past);
      if (Math.round(next) === WORLD) place(reel);
    };
    frame = requestAnimationFrame(tick);

    let wide = innerWidth;
    let tall = innerHeight;
    let wait: ReturnType<typeof setTimeout> | undefined;
    const resized = () => {
      if (innerWidth === wide && Math.abs(innerHeight - tall) < 140) return;
      [wide, tall] = [innerWidth, innerHeight];
      clearTimeout(wait);
      wait = setTimeout(() => {
        if (!reel) return;
        reel.fit();
        place(reel);
      }, 150);
    };
    addEventListener('resize', resized);

    void import('./reel.ts')
      .then(({ openReel }) =>
        closed || !host.current ? undefined : openReel(host.current, still),
      )
      .then((opened) => {
        if (!opened) return;
        if (closed) return opened.dispose();
        reel = opened;
        reel.draw(time.get(), 0);
        place(reel);
        host.current?.setAttribute('data-shown', '');
      });

    return () => {
      closed = true;
      cancelAnimationFrame(frame);
      clearTimeout(wait);
      removeEventListener('resize', resized);
      lenis?.destroy();
      smooth.current = null;
      reel?.dispose();
    };
  }, [still, time, labels]);

  const go = (scene: number) => {
    const top = (scene / LAST) * longOf(host.current);
    if (smooth.current) smooth.current.scrollTo(top, { duration: 1.6 });
    else scrollTo({ top, behavior: 'instant' });
  };

  return { host, time, go, isNight };
};
