import { useGesture, useSwipe } from '@kestack/use-gesture';
import type { SwipeRelease } from '@kestack/use-gesture/types';
import { useEffect, useRef } from 'react';
import { FLICK, REVERSAL } from './motion.ts';

export type Drag = {
  readonly start: () => void;
  readonly follow: (right: number) => void;
  readonly release: (velocity: number, reversed: boolean) => void;
};

export function SwipeAway({
  enabled,
  drag,
}: {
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
    latest.current.release(
      at === undefined ? 0 : at.velocity,
      at === undefined || at.furthest - at.offset > REVERSAL,
    );
  };

  const swipe = useSwipe({
    direction: 'right',
    fingers: 1,
    commit: { velocity: FLICK },
    reversal: REVERSAL,
    enabled,
    onStart: () => {
      tracking.current = true;
      moved.current = true;
      latest.current.start();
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
        latest.current.follow(along);
      }),
    [swipe.along],
  );

  return null;
}
