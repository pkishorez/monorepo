import {
  type AnimationPlaybackControls,
  animate,
  type MotionValue,
  useMotionValue,
  useTransform,
} from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useGesture } from '../shared/gesture/index.ts';
import { type SwipeRelease, tension, useSwipe } from '../shared/swipe/index.ts';

export type SidebarOptions = {
  /** The screen edge it lives on. */
  readonly side: 'left' | 'right';
  /** Its width in px: how far it travels. */
  readonly width: number;
  /** Whether it is open, when the app controls it. */
  readonly open?: boolean;
  /** Whether it starts open, when it controls itself. */
  readonly defaultOpen?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  /**
   * Opt in to opening only from a strip along `side`, this many px wide.
   * Without it, a Swipe that starts anywhere opens it. Either way a
   * one-finger touch that starts in the strip, EDGE_STRIP px wide without
   * `edge`, is always the sidebar's, even over a list that scrolls or a zone
   * inside that wants its Direction.
   */
  readonly edge?: number | undefined;
  /** Whether Swipes open and close it: true by default. */
  readonly enabled?: boolean;
  /**
   * How far past fully open a Swipe may pull it, in px: it gives with capped
   * tension, never more than this, and springs back on release. 0, a dead
   * stop at open, by default.
   */
  readonly stretch?: number;
};

export type Sidebar = {
  /** Its translateX in px: `-width` or `width` closed, 0 open, past open by at most `stretch`. */
  readonly x: MotionValue<number>;
  /** 0 closed to 1 open, for a scrim. */
  readonly progress: MotionValue<number>;
  readonly open: boolean;
  readonly setOpen: (open: boolean) => void;
  /** Whether fingers are moving it now. */
  readonly dragging: boolean;
};

// Drawer-fast, no bounce; shutting is quicker than opening, as the eye has
// already moved on. A Swipe's velocity still carries into either.
const OPEN_SPRING = {
  type: 'spring',
  visualDuration: 0.13,
  bounce: 0,
} as const;
const CLOSE_SPRING = {
  type: 'spring',
  visualDuration: 0.1,
  bounce: 0,
} as const;

/** How wide the edge strip that is always the sidebar's is, in px, without `edge`. */
const EDGE_STRIP = 24;

/**
 * How much of its width a Swipe, carried by its momentum, must travel to
 * open or close it: under half, so a relaxed drag does it on a phone, where
 * it spans the screen.
 */
const COMMIT = 0.3;

/**
 * A sidebar that follows a Swipe toward open, from anywhere or only from its
 * `edge`, and a Swipe back from anywhere to close, then settles open or
 * closed by where the fingers' momentum would carry it, past COMMIT of its
 * width either way.
 */
export function useSidebar(options: SidebarOptions): Sidebar {
  const { side, width, edge, enabled = true, stretch = 0 } = options;
  const [own, setOwn] = useState(options.defaultOpen ?? false);
  const open = options.open ?? own;
  // Which way opening moves x, and x when closed.
  const sign = side === 'left' ? 1 : -1;
  const closed = -sign * width;
  const at = (amount: number) => {
    const past = Math.max(amount, 0) - width;
    return (
      closed +
      sign * (past > 0 ? width + tension(past, stretch) : Math.max(amount, 0))
    );
  };
  const furthest = sign * stretch;

  // Where the springs put it, which may overshoot; `x` stops dead at closed,
  // and `stretch` past open.
  const position = useMotionValue(at(open ? width : 0));
  const x = useMotionValue(position.get());
  useEffect(
    () =>
      position.on('change', (v) =>
        x.set(
          Math.min(
            Math.max(v, Math.min(closed, furthest)),
            Math.max(closed, furthest),
          ),
        ),
      ),
    [position, x, closed, furthest],
  );
  const progress = useTransform(x, [closed, 0], [0, 1]);
  const moving = useRef<'open' | 'close' | undefined>(undefined);
  // How open it was, in px, when fingers took it.
  const base = useRef(0);
  const animation = useRef<AnimationPlaybackControls | undefined>(undefined);
  // Where it is headed, so settling after a Swipe is not redone as `open` catches up.
  const target = useRef(open);

  const settle = (next: boolean, velocity = 0) => {
    moving.current = undefined;
    target.current = next;
    animation.current?.stop();
    // Reduced motion, and use-keys' Vim Mode (`data-vim` on <html>), jump.
    if (
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
      document.documentElement.hasAttribute('data-vim')
    ) {
      position.jump(at(next ? width : 0));
      return;
    }
    animation.current = animate(position, at(next ? width : 0), {
      ...(next ? OPEN_SPRING : CLOSE_SPRING),
      velocity,
    });
  };

  const change = (next: boolean) => {
    if (next === open) return;
    if (options.open === undefined) setOwn(next);
    options.onOpenChange?.(next);
  };

  const setOpen = (next: boolean) => {
    settle(next);
    change(next);
  };

  useEffect(() => {
    if (target.current !== open) settle(open);
  });

  // A new width, as the window is resized while it spans the screen, moves
  // where open and closed are: it is put back where its state says, at
  // once, or a closed sidebar would read as part open. Not under fingers.
  const sized = useRef(width);
  useEffect(() => {
    if (sized.current === width) return;
    sized.current = width;
    if (moving.current) return;
    animation.current?.stop();
    const place = at(target.current ? width : 0);
    position.jump(place);
    x.jump(place);
  });

  // Fingers take it from wherever it is, even mid-spring.
  const grab = (way: 'open' | 'close') => () => {
    animation.current?.stop();
    base.current = sign * (x.get() - closed);
    moving.current = way;
  };

  // Opening Swipes measure toward open, closing ones toward closed.
  const release = (way: 'open' | 'close') => (at?: SwipeRelease) => {
    if (moving.current !== way) return;
    if (at === undefined) return settle(open);
    const headed =
      way === 'open'
        ? base.current + at.projected
        : base.current - at.projected;
    const opens =
      way === 'open' ? headed >= width * COMMIT : headed > width * (1 - COMMIT);
    settle(opens, (way === 'open' ? sign : -sign) * at.velocity);
    change(opens);
  };

  // With `stretch`, a Swipe toward open while open pulls it past open.
  const opening = useSwipe({
    enabled: enabled && (!open || stretch > 0),
    direction: side === 'left' ? 'right' : 'left',
    ...(edge === undefined ? {} : { from: { edge: side, within: edge } }),
    onStart: grab('open'),
    onCommit: release('open'),
    onCancel: (_reason, at) => release('open')(at),
  });
  const closing = useSwipe({
    enabled: enabled && open,
    direction: side === 'left' ? 'left' : 'right',
    onStart: grab('close'),
    onCommit: release('close'),
    onCancel: (_reason, at) => release('close')(at),
  });

  // Its side's edge is its own, open or closed: a swipe there while open does
  // nothing, which beats the browser going back a page. And a one-finger
  // touch landing in its strip is its zone's, even where a zone inside wants
  // its Direction, so a swipe from the edge always moves it. A touch with
  // more fingers is left to the zones, for gestures such as a resting thumb.
  const strip = edge ?? EDGE_STRIP;
  useGesture({
    enabled,
    guardsEdge: side,
    captures: (point, pointers) =>
      [...pointers.values()].filter((finger) => finger.end === undefined)
        .length === 1 &&
      (side === 'left' ? point.x <= strip : point.x >= innerWidth - strip),
  });

  useEffect(() => {
    const offOpen = opening.offset.on('change', (offset) => {
      if (moving.current === 'open') position.set(at(base.current + offset));
    });
    const offClose = closing.offset.on('change', (offset) => {
      if (moving.current === 'close') position.set(at(base.current - offset));
    });
    return () => {
      offOpen();
      offClose();
    };
  });

  useEffect(() => () => animation.current?.stop(), []);

  return {
    x,
    progress,
    open,
    setOpen,
    dragging: opening.state === 'tracking' || closing.state === 'tracking',
  };
}
