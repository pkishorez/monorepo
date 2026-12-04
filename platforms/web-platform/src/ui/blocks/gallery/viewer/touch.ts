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

/*
 * What fingers do to the item shown, read from @kestack/use-gesture's
 * `useGesture` as one Gesture at a time. Whenever a finger lands or
 * lifts, what the fingers down mean is read again from where the item
 * is then, so a pinch that loses a finger carries on as a pan.
 *
 * - Two fingers pinch it about the spot between them, and move it as
 *   that spot moves. Twisted past 15°, they turn it too; let go, it
 *   snaps to the nearest quarter turn.
 * - One finger, zoomed in, pans it. Past its edge, it pulls the next
 *   item in, if there is one that way; otherwise the edge gives.
 * - One finger, fitted, decides by the way it first goes. Sideways, the
 *   row of items follows it, and a light flick is enough to move on.
 *   Up or down, the item is lifted: it follows
 *   the finger anywhere, shrinking and fading the backdrop as it goes
 *   down, and let go a little below where it was taken, it closes.
 * - A tap shows or hides the controls; two taps close together zoom in
 *   on that spot, or back out. The first tap waits to see if a second
 *   follows.
 */

/** Moved less than this many px, a touch is a tap. */
const TAP_PX = 8;
/** Two taps within this many ms and px of each other are a double tap. */
const DOUBLE_MS = 250;
const DOUBLE_PX = 32;
/** Twisted past this many degrees, two fingers turn the item too. */
const TWIST_START = 15;
/** Let go this far below where it was taken, moving down or still, a lifted item closes. */
const CLOSE_PX = 60;
/** Flicked down this fast, in px/s, it closes from anywhere. */
const CLOSE_FLICK = 300;
/**
 * A finger's speed as it lifts is how far it went over its last 100ms:
 * its Motion values read 0 by then, as it lifts where it last moved.
 */
const SPEED_WINDOW = 100;

/** Flicked toward the next item at least this fast, in px/s, however short the flick, it moves there. */
const STEP_FLICK = 200;
/**
 * Otherwise, where the swipe was headed counts: how far it went plus as
 * far again as its speed carries it in this many seconds. Headed past a
 * quarter of the width, it moves to the next item; pulled back short of
 * that, it stays.
 */
const PROJECTION = 0.2;
const STEP_SHARE = 0.25;

/** Whether a swipe let go `moved` px out, at `speed` px/s, goes on to the next item. */
const commits = (moved: number, speed: number, width: number): boolean => {
  const toward = Math.sign(moved);
  if (toward === 0) return false;
  if (speed * toward >= STEP_FLICK) return true;
  return (moved + speed * PROJECTION) * toward >= width * STEP_SHARE;
};

/** What the touches move, and what they end in: the viewer's side. */
export type Stage = {
  /** Where the item shown is now. */
  readonly now: () => Place;
  /** Its base size. */
  readonly base: () => Size;
  /** The area it is fitted in, in viewport px. */
  readonly area: () => Box;
  /** Whether there is an item that way: -1 the one before, 1 the one after. */
  readonly canStep: (by: -1 | 1) => boolean;
  /** Puts the item there, at once. */
  readonly set: (place: Place) => void;
  /** Moves the row of items `offset` px sideways, at once. */
  readonly slide: (offset: number) => void;
  /** Sets how much of the backdrop shows, from 0 to 1, at once. */
  readonly fade: (backdrop: number) => void;
  /** Lets go: the item springs to where it may rest, carried on by `fling` px/s. */
  readonly settle: (fling?: Point) => void;
  readonly step: (by: -1 | 1, speed: number) => void;
  /** Ends a slide to the next item at once, so a new touch takes the item it was going to. */
  readonly interrupt: () => void;
  readonly close: () => void;
  /** In on `at`, in viewport px, or back out to fitted. */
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
      /** How far the twist had gone when it started turning the item; none until then. */
      twist: number | null;
    }
  | {
      readonly as: 'pan';
      readonly from: Place;
      readonly finger: Pointer;
      readonly at: Point;
      /** How far past its edge it pulls the next item in. */
      pulled: number;
    }
  | {
      readonly as: 'swipe';
      readonly from: Place;
      readonly finger: Pointer;
      readonly at: Point;
      /** Which way it goes, once the finger has moved enough to tell. */
      axis: 'x' | 'y' | null;
      /** Whether the controls showed when it was lifted. */
      controls: boolean;
    };

/** Where a finger was, and when, in ms. */
type Sample = Point & { readonly t: number };

/**
 * How fast, in px/s, a finger went over its last `SPEED_WINDOW` ms. A
 * flick over before a frame could see it has no trail: its speed is how
 * far it went over the whole touch.
 */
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
/** A difference of angles, the short way round: between -180 and 180. */
const turnOf = (degrees: number) =>
  ((((degrees + 180) % 360) + 360) % 360) - 180;

/** Follows the touches on the stage while `enabled`. Call it inside the Gesture Zone. */
export function useTouch(stage: Stage, enabled: boolean): void {
  const hold = useRef<Hold | null>(null);
  /** Where the one finger down has been lately, for its speed as it lifts. */
  const trail = useRef<Sample[]>([]);
  const frame = useRef(0);
  const lastTap = useRef<{ t: number; at: Point } | null>(null);
  const pendingTap = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  /** A point on the screen, as an offset from the area's centre. */
  const inArea = (at: Point): Point => {
    const area = stage.area();
    return { x: at.x - area.x - area.w / 2, y: at.y - area.y - area.h / 2 };
  };

  /** What the fingers down mean, from where the item is now. */
  const take = (pointers: Pointers) => {
    const [first, second] = down(pointers);
    const from = stage.now();
    // A new hold starts a new trail; the last finger lifting keeps it, for the end.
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
    // The last finger lifting leaves what they did, for the end to read.
  };

  /** Every frame while fingers are down: the item where they put it. */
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
      // Past fitted or the furthest zoom it gives, and settles back once let go.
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
      // Past an edge, towards an item there is, the row follows instead.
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
        // The spot taken stays under the finger as the item shrinks.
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

  /** A tap: the controls, once it is clear no second tap follows; or a double tap's zoom. */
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
    // The whole screen is the item's: every way it moves.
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
      // A flick over before a frame could tell its way: told by where it ended.
      if (was?.as === 'swipe' && was.axis === null)
        was.axis = Math.abs(moved.x) > Math.abs(moved.y) ? 'x' : 'y';
      // A tap moved nothing, so there is nothing to settle.
      if (Math.hypot(moved.x, moved.y) < TAP_PX)
        return tap({ x: only.start.x, y: only.start.y });
      lastTap.current = null;
      preventClick();
      // Zoomed in: pulled past its edge and let go toward the next
      // item, it goes there; otherwise it carries on the way it was flung.
      if (was?.as === 'pan') {
        if (commits(was.pulled, speed.x, stage.area().w))
          return stage.step(was.pulled > 0 ? -1 : 1, speed.x);
        return stage.settle(speed);
      }
      // Fitted and swiped sideways: flicked, or headed far enough.
      if (was?.as === 'swipe' && was.axis === 'x') {
        const by = moved.x < 0 ? 1 : -1;
        if (stage.canStep(by) && commits(moved.x, speed.x, stage.area().w))
          return stage.step(by, speed.x);
        return stage.settle();
      }
      // Lifted: let go below where it was, unless moving back up, or flicked down.
      if (was?.as === 'swipe' && was.axis === 'y') {
        if ((moved.y >= CLOSE_PX && speed.y > -150) || speed.y >= CLOSE_FLICK)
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
