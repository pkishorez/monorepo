import {
  type AnimationPlaybackControls,
  animate,
  type MotionValue,
  useMotionValue,
  useTransform,
} from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useGesture, useIsMotionReduced } from '../../gesture/index.ts';
import {
  EDGE_STRIP,
  isOneFingerAt,
  type SwipeRelease,
  tension,
  useSwipe,
} from '../../swipe/index.ts';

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
   *
   * Without it, a Swipe that starts anywhere opens it. Either way a one-finger
   * touch that starts in the strip, EDGE_STRIP px wide without `edge`, is
   * always the sidebar's, even over a list that scrolls or a zone inside that
   * wants its Direction.
   */
  readonly edge?: number | undefined;
  /** Fingers crossed the point where letting go will act, or came back over it: for a haptic. */
  readonly onPass?: (passed: boolean) => void;
  /** Whether Swipes open and close it: true by default. */
  readonly enabled?: boolean;
  /**
   * How far past fully open a Swipe may pull it, in px: it gives with capped
   * tension, never more than this, and springs back on release.
   *
   * 0, a dead stop at open, by default.
   */
  readonly stretch?: number;
  /**
   * How long it seems to take to settle, in seconds, open or closed.
   *
   * Without it, it is as quick as a drawer. A panel that swaps places with the
   * whole screen reads better at about 0.25.
   */
  readonly visualDuration?: number;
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

/**
 * A sidebar that follows a Swipe toward open, from anywhere or only from its
 * `edge`, and a Swipe back from anywhere to close, then settles by
 * where the fingers' momentum would carry it: past 40% of its width it goes,
 * and short of it stays as it was.
 */
export function useSidebar(options: SidebarOptions): Sidebar {
  const reduced = useIsMotionReduced();
  const {
    side,
    width,
    edge,
    enabled = true,
    stretch = 0,
    visualDuration,
  } = options;
  const [own, setOwn] = useState(options.defaultOpen ?? false);
  const open = options.open ?? own;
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
  const base = useRef(0);
  const animation = useRef<AnimationPlaybackControls | undefined>(undefined);
  const target = useRef(open);

  const settle = (next: boolean, velocity = 0) => {
    moving.current = undefined;
    target.current = next;
    animation.current?.stop();
    if (reduced()) {
      position.jump(at(next ? width : 0));
      return;
    }
    animation.current = animate(position, at(next ? width : 0), {
      ...(next ? OPEN_SPRING : CLOSE_SPRING),
      ...(visualDuration !== undefined && { visualDuration }),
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

  const grab = (way: 'open' | 'close') => () => {
    animation.current?.stop();
    base.current = sign * (x.get() - closed);
    moving.current = way;
  };

  const release = (way: 'open' | 'close', goes: boolean, at?: SwipeRelease) => {
    if (moving.current !== way) return;
    const next = goes ? way === 'open' : open;
    settle(next, (way === 'open' ? sign : -sign) * (at?.velocity ?? 0));
    change(next);
  };

  const opening = useSwipe({
    enabled: enabled && (!open || stretch > 0),
    direction: side === 'left' ? 'right' : 'left',
    ...(edge === undefined ? {} : { from: { edge: side, within: edge } }),
    onStart: grab('open'),
    travel: () => ({ span: width, from: base.current }),
    onPass: (passed) => options.onPass?.(passed),
    onCommit: (at) => release('open', true, at),
    onCancel: (_reason, at) => release('open', false, at),
  });
  const closing = useSwipe({
    enabled: enabled && open,
    direction: side === 'left' ? 'left' : 'right',
    onStart: grab('close'),
    travel: () => ({ span: width, from: width - base.current }),
    onPass: (passed) => options.onPass?.(passed),
    onCommit: (at) => release('close', true, at),
    onCancel: (_reason, at) => release('close', false, at),
  });

  useGesture({
    enabled,
    guardsEdge: side,
    captures: (point, pointers) =>
      isOneFingerAt(side, edge ?? EDGE_STRIP, point, pointers.values()),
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
