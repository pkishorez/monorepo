import { useGesture } from '@kestack/use-gesture';
import type { Pointer, Pointers } from '@kestack/use-gesture/types';
import { useEffect, useRef } from 'react';
import {
  MAX_ZOOM,
  about,
  fitScale,
  isZoomed,
  lifted,
  room,
  rubber,
} from './place.ts';
import type { Box, Place, Point, Size } from './place.ts';

const TAP_PX = 8;
const DOUBLE_MS = 250;
const DOUBLE_PX = 32;
const TWIST_START = 15;
const CLOSE_PX = 60;
const CLOSE_FLICK = 300;
const RISING_SPEED = 150;
const SPEED_WINDOW = 100;

const STEP_FLICK = 200;
const PROJECTION = 0.2;
const STEP_SHARE = 0.25;

const commits = (moved: number, speed: number, width: number): boolean => {
  const toward = Math.sign(moved);
  if (toward === 0) return false;
  if (speed * toward >= STEP_FLICK) return true;
  return (moved + speed * PROJECTION) * toward >= width * STEP_SHARE;
};

export type Stage = {
  readonly now: () => Place;
  readonly base: () => Size;
  readonly area: () => Box;
  readonly canStep: (by: -1 | 1) => boolean;
  readonly set: (place: Place) => void;
  readonly slide: (offset: number) => void;
  readonly fade: (backdrop: number) => void;
  readonly settle: (fling?: Point) => void;
  readonly step: (by: -1 | 1, speed: number) => void;
  readonly interrupt: () => void;
  readonly close: () => void;
  readonly toggleZoom: (at: Point) => void;
  readonly controlsShown: () => boolean;
  readonly showControls: (shown: boolean) => void;
};

type Hold =
  | {
      readonly as: 'pinch';
      readonly from: Place;
      readonly fingers: readonly [Pointer, Pointer];
      readonly gap: number;
      readonly angle: number;
      readonly mid: Point;
      twist: number | null;
    }
  | {
      readonly as: 'pan';
      readonly from: Place;
      readonly finger: Pointer;
      readonly at: Point;
      pulled: number;
    }
  | {
      readonly as: 'swipe';
      readonly from: Place;
      readonly finger: Pointer;
      readonly at: Point;
      axis: 'x' | 'y' | null;
      controls: boolean;
    };

type Sample = Point & { readonly t: number };

const speedOf = (trail: ReadonlyArray<Sample>, finger: Pointer): Point => {
  const now = performance.now();
  const end = point(finger);
  const from = trail.find((sample) => now - sample.t <= SPEED_WINDOW);
  if (from !== undefined && now - from.t >= 8) {
    const seconds = (now - from.t) / 1000;
    return { x: (end.x - from.x) / seconds, y: (end.y - from.y) / seconds };
  }
  const seconds = Math.max(8, (finger.end?.t ?? 0) - finger.start.t) / 1000;
  return { x: finger.dx.get() / seconds, y: finger.dy.get() / seconds };
};

const point = (finger: Pointer): Point => ({
  x: finger.x.get(),
  y: finger.y.get(),
});
const down = (pointers: Pointers) =>
  [...pointers.values()].filter((finger) => finger.end === undefined);
const degreesOf = (a: Point, b: Point) =>
  (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
const turnOf = (degrees: number) =>
  ((((degrees + 180) % 360) + 360) % 360) - 180;

export function useTouch(stage: Stage, enabled: boolean): void {
  const hold = useRef<Hold | null>(null);
  const trail = useRef<Sample[]>([]);
  const frame = useRef(0);
  const lastTap = useRef<{ t: number; at: Point } | null>(null);
  const pendingTap = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  const inArea = (at: Point): Point => {
    const area = stage.area();
    return { x: at.x - area.x - area.w / 2, y: at.y - area.y - area.h / 2 };
  };

  const take = (pointers: Pointers) => {
    const [first, second] = down(pointers);
    const from = stage.now();
    if (first !== undefined) trail.current = [];
    if (first !== undefined && second !== undefined) {
      const a = point(first);
      const b = point(second);
      hold.current = {
        as: 'pinch',
        from,
        fingers: [first, second],
        gap: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
        angle: degreesOf(a, b),
        mid: inArea({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }),
        twist: null,
      };
    } else if (first !== undefined) {
      hold.current = isZoomed(from, stage.base(), stage.area())
        ? { as: 'pan', from, finger: first, at: point(first), pulled: 0 }
        : {
            as: 'swipe',
            from,
            finger: first,
            at: point(first),
            axis: null,
            controls: stage.controlsShown(),
          };
    }
  };

  const follow = () => {
    const now = hold.current;
    if (now?.as === 'pan' || now?.as === 'swipe') {
      const t = performance.now();
      trail.current.push({ ...point(now.finger), t });
      while (t - (trail.current[0]?.t ?? t) > SPEED_WINDOW * 2)
        trail.current.shift();
    }
    const base = stage.base();
    const area = stage.area();
    if (now?.as === 'pinch') {
      const [a, b] = now.fingers.map(point) as [Point, Point];
      const gap = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
      const twisted = turnOf(degreesOf(a, b) - now.angle);
      if (now.twist === null && Math.abs(twisted) > TWIST_START)
        now.twist = Math.sign(twisted) * TWIST_START;
      const degrees = now.twist === null ? 0 : twisted - now.twist;
      const fit = fitScale(base, area, now.from.turn);
      const scale = rubber(
        now.from.scale * (gap / now.gap),
        fit,
        fit * MAX_ZOOM,
      );
      stage.set(
        about(
          now.from,
          scale / now.from.scale,
          degrees,
          now.mid,
          inArea({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }),
        ),
      );
    } else if (now?.as === 'pan') {
      const at = point(now.finger);
      const free = room(now.from, base, area);
      const x = now.from.x + at.x - now.at.x;
      const y = now.from.y + at.y - now.at.y;
      const past = x > free.x ? x - free.x : x < -free.x ? x + free.x : 0;
      const toward = past > 0 ? -1 : 1;
      now.pulled = past !== 0 && stage.canStep(toward) ? past : 0;
      stage.slide(now.pulled);
      stage.set({
        ...now.from,
        x: now.pulled === 0 ? rubber(x, -free.x, free.x) : x - now.pulled,
        y: rubber(y, -free.y, free.y),
      });
    } else if (now?.as === 'swipe') {
      const at = point(now.finger);
      const dx = at.x - now.at.x;
      const dy = at.y - now.at.y;
      if (now.axis === null && Math.hypot(dx, dy) >= TAP_PX) {
        now.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
        if (now.axis === 'y') stage.showControls(false);
      }
      if (now.axis === 'x')
        stage.slide(stage.canStep(dx < 0 ? 1 : -1) ? dx : dx / 3);
      if (now.axis === 'y') {
        const { shrink, backdrop } = lifted(dy, area.h);
        const taken = inArea(now.at);
        const finger = inArea(at);
        stage.set({
          ...now.from,
          scale: now.from.scale * shrink,
          x: finger.x - (taken.x - now.from.x) * shrink,
          y: finger.y - (taken.y - now.from.y) * shrink,
        });
        stage.fade(backdrop);
      }
    }
    frame.current = requestAnimationFrame(follow);
  };

  const tap = (at: Point) => {
    const last = lastTap.current;
    const t = performance.now();
    clearTimeout(pendingTap.current);
    if (
      last !== null &&
      t - last.t < DOUBLE_MS &&
      Math.hypot(at.x - last.at.x, at.y - last.at.y) < DOUBLE_PX
    ) {
      lastTap.current = null;
      return stage.toggleZoom(at);
    }
    lastTap.current = { t, at };
    pendingTap.current = setTimeout(
      () => stage.showControls(!stage.controlsShown()),
      DOUBLE_MS,
    );
  };

  useGesture({
    enabled,
    directions: 'all',
    onStart: (pointers) => {
      stage.interrupt();
      take(pointers);
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(follow);
    },
    onPointer: (_pointer, pointers) => take(pointers),
    onEnd: (pointers, { interrupted, preventClick }) => {
      cancelAnimationFrame(frame.current);
      const was = hold.current;
      hold.current = null;
      const all = [...pointers.values()];
      const [only] = all;
      if (interrupted || only === undefined || all.length > 1) {
        lastTap.current = null;
        return stage.settle();
      }
      const moved = { x: only.dx.get(), y: only.dy.get() };
      const speed = speedOf(trail.current, only);
      if (was?.as === 'swipe' && was.axis === null)
        was.axis = Math.abs(moved.x) > Math.abs(moved.y) ? 'x' : 'y';
      if (Math.hypot(moved.x, moved.y) < TAP_PX)
        return tap({ x: only.start.x, y: only.start.y });
      lastTap.current = null;
      preventClick();
      if (was?.as === 'pan') {
        if (commits(was.pulled, speed.x, stage.area().w))
          return stage.step(was.pulled > 0 ? -1 : 1, speed.x);
        return stage.settle(speed);
      }
      if (was?.as === 'swipe' && was.axis === 'x') {
        const by = moved.x < 0 ? 1 : -1;
        if (stage.canStep(by) && commits(moved.x, speed.x, stage.area().w))
          return stage.step(by, speed.x);
        return stage.settle();
      }
      if (was?.as === 'swipe' && was.axis === 'y') {
        if (
          (moved.y >= CLOSE_PX && speed.y > -RISING_SPEED) ||
          speed.y >= CLOSE_FLICK
        )
          return stage.close();
        stage.showControls(was.controls);
      }
      stage.settle();
    },
  });

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      clearTimeout(pendingTap.current);
    },
    [],
  );
}
