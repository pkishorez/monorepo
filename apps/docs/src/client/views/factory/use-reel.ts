import { type RefObject, useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { type MotionValue, useMotionValue } from 'motion/react';
import type { Reel } from './reel.ts';
import { EMPTY, LAST, TURNS, WORLD } from './scenes.ts';

const CLOSE = 0.0004;
const SOFT = 0.085;
const TOUCH = 0.09;
const CALM = 12;
const GAP = 6;
const EDGE = 30;
const DOT = 0.5234;
const BEHIND = 0.4;
const CATCHES = 0.5;
const FOLLOWS = 0.08;

const longOf = (host: HTMLElement | null) =>
  Math.max(
    1,
    document.documentElement.scrollHeight - (host?.offsetHeight ?? innerHeight),
  );

export const useReel = (
  still: boolean,
  labels: RefObject<HTMLElement | null>,
): {
  readonly dots: RefObject<HTMLDivElement | null>;
  readonly stage: 'loading' | 'open' | 'failed';
  readonly host: RefObject<HTMLDivElement | null>;
  readonly time: MotionValue<number>;
  readonly go: (scene: number) => void;
  readonly night: MotionValue<number>;
  readonly isNight: boolean | undefined;
} => {
  const host = useRef<HTMLDivElement>(null);
  const dots = useRef<HTMLDivElement>(null);
  const time = useMotionValue(EMPTY);
  const night = useMotionValue(0);
  const smooth = useRef<Lenis | null>(null);
  const [stage, setStage] = useState<'loading' | 'open' | 'failed'>('loading');
  const [isNight, setIsNight] = useState<boolean>();

  useEffect(() => {
    const opening = import('./reel.ts');
    let reel: Reel | undefined;
    let closed = false;
    let frame = 0;
    let last = performance.now();
    let drawn = -1;
    let drawnAt = 0;
    let busy = 0;
    let behind = 0;
    let long = longOf(host.current);
    let [across, deep] = [innerWidth, innerHeight];
    const lifts: number[] = [];
    let sizes: readonly { half: number; high: number }[] = [];

    const measure = () => {
      long = longOf(host.current);
      [across, deep] = [innerWidth, host.current?.offsetHeight ?? innerHeight];
      sizes = [...(labels.current?.children ?? [])].map((label) => {
        const { width, height } = label.getBoundingClientRect();
        return { half: width / 2, high: height + GAP };
      });
    };
    const lenis = still ? null : new Lenis({ lerp: SOFT, autoRaf: false });
    smooth.current = lenis;
    const late = matchMedia('(pointer: coarse)').matches ? TOUCH : 0;

    const place = ({ homes }: Reel) => {
      const kept: { left: number; top: number; half: number }[] = [];
      homes()
        .map(({ at: [x, y], seen }, i) => ({
          x,
          y,
          seen,
          label: labels.current?.children[i],
          size: sizes[i],
          i,
        }))
        .toSorted((a, b) => b.y - a.y)
        .forEach(({ x, y, seen, label, size, i }) => {
          if (!(label instanceof HTMLElement) || !size) return;
          label.style.opacity = `${seen}`;
          label.style.visibility = seen < 0.1 ? 'hidden' : '';
          const { half, high } = size;
          const left = Math.min(
            across - half - EDGE,
            Math.max(half + GAP, x * across),
          );
          let top = y * deep;
          for (const one of kept)
            if (
              seen > 0 &&
              Math.abs(one.left - left) < one.half + half + GAP &&
              Math.abs(one.top - top) < high
            )
              top = one.top - high;
          if (seen > 0) kept.push({ left, top, half });
          const lift = y * deep - top;
          const lifted = lifts[i] ?? lift;
          lifts[i] = lifted + (lift - lifted) * FOLLOWS;
          label.style.transform = `translate(${left}px, ${y * deep - lifts[i]}px) translate(-50%, -100%)`;
        });
    };
    const target = () => {
      const top = lenis?.scroll ?? scrollY;
      const t = Math.min(LAST, Math.max(0, (top / long) * LAST));
      return still ? Math.round(t) : t;
    };
    const tick = (at: number) => {
      frame = requestAnimationFrame(tick);
      lenis?.raf(at);
      const past = at - last;
      last = at;
      const seconds = Math.min(0.1, past / 1000);
      const isArriving = reel?.isArriving() ?? false;
      behind = isArriving ? BEHIND : Math.max(0, behind - seconds * CATCHES);
      const isEmpty = reel ? isArriving : !still && target() < 0.5;
      const to = isEmpty ? EMPTY : target();
      const now = time.get();
      const slow = Math.max(late, behind);
      const share = still || slow === 0 ? 1 : 1 - Math.exp(-seconds / slow);
      const next = Math.abs(to - now) < CLOSE ? to : now + (to - now) * share;
      time.set(next);
      if (!reel) return;
      const shown = Math.max(0, next);
      const isBusy =
        shown !== drawn || reel.isMoving() || (!still && next > TURNS);
      night.set(reel.night());
      setIsNight(reel.night() > 0.5);
      if (still && !isBusy) return;
      if (!isBusy && at - drawnAt < CALM) {
        busy = 0;
        return;
      }
      reel.draw(shown, Math.min(0.1, Math.max(0, at - drawnAt) / 1000));
      drawn = shown;
      drawnAt = at;
      busy = isBusy ? busy + 1 : 0;
      if (busy > 3) reel.pace(past);
      if (Math.round(next) === WORLD) place(reel);
    };
    frame = requestAnimationFrame(tick);

    const sizeNow = () => {
      const { offsetWidth = 0, offsetHeight = 0 } = host.current ?? {};
      return `${offsetWidth} ${offsetHeight}`;
    };
    let size = sizeNow();
    let wait: ReturnType<typeof setTimeout> | undefined;
    const resized = () => {
      const now = sizeNow();
      if (now === size) return;
      size = now;
      measure();
      clearTimeout(wait);
      wait = setTimeout(() => {
        if (!reel) return;
        reel.fit();
        place(reel);
      }, 150);
    };
    addEventListener('resize', resized);
    const tapped = ({ clientX, clientY, detail }: MouseEvent) => {
      if (still || detail === 0) return;
      reel?.tap((clientX / across) * 2 - 1, 1 - (clientY / deep) * 2);
    };
    addEventListener('click', tapped);

    const land = async ({ dots: spotOf }: Reel) => {
      const box = dots.current;
      if (!box) return;
      const parts = box.getAnimations({ subtree: true });
      await Promise.all(
        parts.map((part) => {
          const { currentIteration } = part.effect?.getComputedTiming() ?? {};
          const next = (currentIteration ?? 0) + 1;
          part.effect?.updateTiming({ iterations: next + (next % 2) });
          return part.finished;
        }),
      ).catch(() => undefined);
      const { left, top, width, height } = box.getBoundingClientRect();
      const { at, across: big } = spotOf();
      const tall = host.current?.offsetHeight ?? innerHeight;
      const x = at[0] * innerWidth - left - width / 2;
      const y = at[1] * tall - top - height / 2;
      box.style.transform = `translate(${x}px, ${y}px) scale(${(big * innerWidth) / (width * DOT)})`;
      await Promise.all(box.getAnimations().map((part) => part.finished)).catch(
        () => undefined,
      );
    };
    const open = async () => {
      const { openReel } = await opening;
      if (closed || !host.current) return;
      const opened = await openReel(host.current, { still, from: target() });
      if (closed) return opened.dispose();
      opened.draw(target(), 0);
      if (!still) await land(opened);
      if (closed) return opened.dispose();
      night.set(opened.night());
      measure();
      place(opened);
      host.current.setAttribute('data-shown', '');
      setStage('open');
      opened.arrive();
      last = performance.now();
      drawnAt = last;
      reel = opened;
    };
    open().catch((problem: unknown) => {
      console.error(problem);
      if (!closed) setStage('failed');
    });

    return () => {
      closed = true;
      cancelAnimationFrame(frame);
      clearTimeout(wait);
      removeEventListener('resize', resized);
      removeEventListener('click', tapped);
      lenis?.destroy();
      smooth.current = null;
      reel?.dispose();
    };
  }, [still, time, night, labels]);

  const go = (scene: number) => {
    const top = (scene / LAST) * longOf(host.current);
    if (smooth.current) smooth.current.scrollTo(top, { duration: 1.6 });
    else scrollTo({ top, behavior: 'instant' });
  };

  return { host, dots, stage, time, night, go, isNight };
};
