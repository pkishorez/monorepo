import { animate, useMotionValue } from 'motion/react';
import type { AnimationPlaybackControls, MotionValue } from 'motion/react';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { tension } from '@kestack/use-gesture';
import { SPRING } from '@kestack/web-platform/ui/foundations';
import {
  OPENS_PAST,
  flickSpeed,
  isFromBottom,
  isOpening,
} from '../shared/index.ts';
import type { Sample } from '../shared/index.ts';
import { isStill } from './still.ts';

const FINGERS = 3;

const GIVE = 120;

export interface Thrown {
  readonly velocity: number;
}

const fingersMiddle = (touches: TouchList) => {
  let sum = 0;
  for (const touch of touches) sum += touch.clientY;
  return sum / touches.length;
};

const pulledHeight = (travel: number, height: number) => {
  const past = height * OPENS_PAST;
  return travel <= past ? travel : past + tension(travel - past, GIVE);
};

interface Run {
  readonly from: number;
  readonly samples: Array<Sample>;
  travel: number;
}

export function useThreeFingers({
  enabled,
  onOpen,
}: {
  readonly enabled: boolean;
  readonly onOpen: (thrown: Thrown) => void;
}): MotionValue<number> {
  const pulled = useMotionValue(0);
  const latest = useRef({ enabled, onOpen });
  useLayoutEffect(() => {
    latest.current = { enabled, onOpen };
  });
  useEffect(() => {
    let run: Run | null = null;
    let settling: AnimationPlaybackControls | null = null;
    const settle = (velocity: number) => {
      settling?.stop();
      settling = isStill()
        ? (pulled.jump(0), null)
        : animate(pulled, 0, { ...SPRING, velocity });
    };
    const started = (event: TouchEvent) => {
      const from = fingersMiddle(event.touches);
      if (
        event.touches.length === FINGERS &&
        latest.current.enabled &&
        isFromBottom(from, innerHeight)
      ) {
        settling?.stop();
        run = { from, samples: [], travel: 0 };
        return;
      }
      if (run !== null && event.touches.length > FINGERS) {
        run = null;
        settle(0);
      }
    };
    const moved = (event: TouchEvent) => {
      if (run === null || event.touches.length !== FINGERS) return;
      const travel = Math.max(0, run.from - fingersMiddle(event.touches));
      run.travel = travel;
      run.samples.push({ at: event.timeStamp, travel });
      if (run.samples.length > 12) run.samples.shift();
      pulled.set(pulledHeight(travel, innerHeight));
    };
    const ended = (event: TouchEvent) => {
      if (run === null || event.touches.length >= FINGERS) return;
      const { travel, samples } = run;
      run = null;
      const velocity = flickSpeed(samples);
      if (isOpening({ travel, velocity, height: innerHeight }))
        return latest.current.onOpen({ velocity });
      settle(velocity);
    };
    const cancelled = () => {
      if (run === null) return;
      run = null;
      settle(0);
    };
    const passive = { passive: true } as const;
    addEventListener('touchstart', started, passive);
    addEventListener('touchmove', moved, passive);
    addEventListener('touchend', ended, passive);
    addEventListener('touchcancel', cancelled, passive);
    return () => {
      removeEventListener('touchstart', started);
      removeEventListener('touchmove', moved);
      removeEventListener('touchend', ended);
      removeEventListener('touchcancel', cancelled);
      settling?.stop();
    };
  }, [pulled]);
  return pulled;
}
