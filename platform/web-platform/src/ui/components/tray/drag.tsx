import { useGesture, useSwipe } from '@kestack/use-gesture';
import type { SwipeRelease } from '@kestack/use-gesture/types';
import { useEffect, useRef } from 'react';
import { FLICK } from './stops.ts';

const REVERSAL = 10;

type Way = 'up' | 'down';

export type Drag = {
  readonly start: () => void;
  readonly follow: (down: number) => void;
  readonly release: (velocity: number) => void;
};

export function SwipeUpDown({
  enabled,
  drag,
}: {
  readonly enabled: boolean;
  readonly drag: Drag;
}) {
  const latest = useRef(drag);
  latest.current = drag;
  const owner = useRef<Way | null>(null);
  const moved = useRef(false);

  const swipeOf = (way: Way) => {
    const sign = way === 'down' ? 1 : -1;
    const release = (at?: SwipeRelease) => {
      if (owner.current !== way) return;
      owner.current = null;
      const turned = at === undefined || at.furthest - at.offset > REVERSAL;
      latest.current.release(turned ? 0 : sign * at.velocity);
    };
    return {
      enabled,
      direction: way,
      fingers: 1,
      commit: { velocity: FLICK },
      reversal: REVERSAL,
      onStart: () => {
        owner.current = way;
        moved.current = true;
        latest.current.start();
      },
      onCommit: release,
      onCancel: (_reason: unknown, at?: SwipeRelease) => release(at),
    } as const;
  };

  const up = useSwipe(swipeOf('up'));
  const down = useSwipe(swipeOf('down'));

  useEffect(
    () =>
      up.along.on('change', (along) => {
        if (owner.current === 'up') latest.current.follow(-along);
      }),
    [up.along],
  );
  useEffect(
    () =>
      down.along.on('change', (along) => {
        if (owner.current === 'down') latest.current.follow(along);
      }),
    [down.along],
  );

  useGesture({
    onStart: () => {
      moved.current = false;
    },
    onEnd: (_pointers, end) => {
      if (moved.current) end.preventClick();
      moved.current = false;
    },
  });

  return null;
}
