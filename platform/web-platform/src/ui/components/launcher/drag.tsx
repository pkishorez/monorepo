import { useGesture, useSwipe } from '@kestack/use-gesture';
import type { Travel } from '@kestack/use-gesture/types';
import { useEffect, useRef } from 'react';
import { feedback } from '../../foundations/index.ts';

export type Drag = {
  readonly start: () => void;
  readonly follow: (right: number) => void;
  readonly travel: () => Travel;
  readonly close: (velocity: number) => void;
  readonly stay: (velocity: number) => void;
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

  const letGo = (way: 'close' | 'stay', velocity = 0) => {
    if (!tracking.current) return;
    tracking.current = false;
    latest.current[way](velocity);
  };

  const swipe = useSwipe({
    direction: 'right',
    fingers: 1,
    travel: () => latest.current.travel(),
    onPass: () => feedback('pass'),
    enabled,
    onStart: () => {
      tracking.current = true;
      moved.current = true;
      latest.current.start();
    },
    onCommit: (at) => letGo('close', at.velocity),
    onCancel: (_reason, at) => letGo('stay', at?.velocity),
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
