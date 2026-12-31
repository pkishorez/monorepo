import { useEffect, useLayoutEffect, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import { GestureProvider, GestureZone, useSwipe } from '@kestack/use-gesture';
import { animate, useMotionValueEvent } from 'motion/react';
import type { AnimationPlaybackControls, MotionValue } from 'motion/react';
import {
  feedback,
  isMotionReduced,
  SPRING,
  useReduceMotion,
} from '@kestack/web-platform/ui/foundations';

const GONE = 0.98;

interface Pulled {
  readonly isOn: boolean;
  readonly isShown: boolean;
  readonly sheet: RefObject<HTMLElement | null>;
  readonly y: MotionValue<number>;
  readonly onAway: () => void;
}

function Pull({ isOn, isShown, sheet, y, onAway }: Pulled) {
  const travel = () =>
    innerHeight - (sheet.current?.offsetTop ?? 0) || innerHeight;
  const span = () => sheet.current?.clientHeight || innerHeight;
  const leaving = useRef<AnimationPlaybackControls | undefined>(undefined);
  const takenAt = useRef<number | null>(null);
  const { offset } = useSwipe({
    enabled: isOn && isShown,
    direction: 'down',
    travel: () => ({ span: span(), from: takenAt.current ?? 0 }),
    onPass: () => feedback('pass'),
    onStart: () => {
      y.stop();
      takenAt.current = y.get();
    },
    onCommit: ({ velocity }) => {
      takenAt.current = null;
      if (isMotionReduced()) return onAway();
      const to = travel();
      leaving.current = animate(y, to, {
        ...SPRING,
        velocity,
        onUpdate: (at) => {
          if (at < to * GONE) return;
          leaving.current?.stop();
          onAway();
        },
      });
    },
    onCancel: () => {
      if (takenAt.current === null) return;
      takenAt.current = null;
      if (isMotionReduced()) y.jump(0);
      else animate(y, 0, SPRING);
    },
  });
  useMotionValueEvent(offset, 'change', (by) => {
    if (takenAt.current !== null) y.set(takenAt.current + by);
  });
  useLayoutEffect(() => {
    if (!isShown || !isOn) y.jump(0);
  }, [isShown, isOn, y]);
  useEffect(() => () => leaving.current?.stop(), []);
  return null;
}

export function PutAway({
  className,
  children,
  ...pulled
}: Pulled & {
  readonly className: string;
  readonly children: ReactNode;
}) {
  return (
    <GestureProvider reducedMotion={useReduceMotion()}>
      <GestureZone
        style={pulled.isOn ? undefined : { userSelect: 'text' }}
        className={className}
      >
        <Pull {...pulled} />
        {children}
      </GestureZone>
    </GestureProvider>
  );
}
