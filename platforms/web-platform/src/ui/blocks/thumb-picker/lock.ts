import { useGesture } from '@kestack/use-gesture';
import type { Pointer } from '@kestack/use-gesture/types';
import { useRef } from 'react';
import type { Point } from './tree-walk/index.ts';

const THUMB_PART = 0.5;
const STILL = 14;

export function useThumbLock(props: {
  readonly enabled: boolean;
  readonly onLock: () => void;
  readonly onMove: (finger: Point) => void;
  readonly onEnd: (lifted: boolean) => void;
}) {
  const thumb = useRef<Pointer>(undefined);
  const mover = useRef<Pointer>(undefined);
  const stop = useRef<Array<() => void>>([]);
  const directions = useRef<'all' | []>([]);
  const latest = useRef(props);
  latest.current = props;

  const release = (lifted: boolean) => {
    if (mover.current === undefined) return;
    for (const off of stop.current) off();
    stop.current = [];
    mover.current = undefined;
    directions.current = [];
    latest.current.onEnd(lifted);
  };

  const follow = (finger: Pointer) => {
    const moved = () =>
      latest.current.onMove({ x: finger.dx.get(), y: finger.dy.get() });
    stop.current.push(
      finger.dx.on('change', moved),
      finger.dy.on('change', moved),
    );
  };

  useGesture({
    enabled: props.enabled,
    get directions() {
      return directions.current;
    },
    onStart: (pointers) => {
      const [first] = pointers.values();
      thumb.current =
        first !== undefined && first.start.x <= window.innerWidth * THUMB_PART
          ? first
          : undefined;
    },
    onPointer: (pointer) => {
      const held = thumb.current;
      if (pointer.end !== undefined) {
        if (pointer.id === mover.current?.id) release(true);
        else if (pointer.id === held?.id) {
          thumb.current = undefined;
          release(false);
        }
        return;
      }
      if (held === undefined || pointer.id === held.id || mover.current) return;
      if (Math.hypot(held.dx.get(), held.dy.get()) > STILL) return;
      mover.current = pointer;
      directions.current = 'all';
      follow(pointer);
      latest.current.onLock();
    },
    onEnd: () => {
      thumb.current = undefined;
      release(false);
    },
  });
}
