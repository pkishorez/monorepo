import { tension, useGesture, useSwipe } from '@kestack/use-gesture';
import type { SwipeRelease } from '@kestack/use-gesture/types';
import { useEffect, useRef } from 'react';
import { FLICK, PULL, REVERSAL } from './motion.ts';

export type Drag = {
  readonly start: (axis: 'x' | 'y') => void;
  readonly follow: (axis: 'x' | 'y', at: number) => void;
  readonly release: (axis: 'x' | 'y', at: SwipeRelease | undefined) => void;
};

export function Pull({
  axis,
  enabled,
  drag,
}: {
  readonly axis: 'x' | 'y';
  readonly enabled: boolean;
  readonly drag: Drag;
}) {
  const latest = useRef(drag);
  latest.current = drag;
  const tracking = useRef(false);
  const moved = useRef(false);

  const release = (at?: SwipeRelease) => {
    if (!tracking.current) return;
    tracking.current = false;
    latest.current.release(axis, at);
  };

  const swipe = useSwipe({
    direction: axis === 'x' ? 'right' : 'down',
    fingers: 1,
    commit: { velocity: FLICK },
    reversal: REVERSAL,
    enabled,
    onStart: () => {
      tracking.current = true;
      moved.current = true;
      latest.current.start(axis);
    },
    onCommit: release,
    onCancel: (_reason, at) => release(at),
  });

  useGesture({
    onStart: () => {
      moved.current = false;
    },
    onEnd: (_pointers, end) => {
      if (moved.current) end.preventClick();
      moved.current = false;
    },
  });

  useEffect(
    () =>
      swipe.along.on('change', (along) => {
        if (!tracking.current) return;
        latest.current.follow(axis, along >= 0 ? along : tension(along, PULL));
      }),
    [swipe.along, axis],
  );

  return null;
}
