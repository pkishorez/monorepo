import { useRef } from 'react';
import type { ReactNode } from 'react';
import { GestureZone, tension, useSwipe } from '@kestack/use-gesture';
import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
} from 'motion/react';
import {
  feedback,
  isMotionReduced,
  SPRING,
} from '@kestack/web-platform/ui/foundations';

const SPAN = 200;

const PULL = 24;

export function Spreads({
  isSpread,
  onSpread,
  children,
}: {
  readonly isSpread: boolean;
  readonly onSpread: (isSpread: boolean) => void;
  readonly children: ReactNode;
}) {
  return (
    <GestureZone className="flex min-h-0 flex-col">
      <Pulled isSpread={isSpread} onSpread={onSpread}>
        {children}
      </Pulled>
    </GestureZone>
  );
}

function Pulled({
  isSpread,
  onSpread,
  children,
}: Parameters<typeof Spreads>[0]) {
  const y = useMotionValue(0);
  const isTaken = useRef(false);
  const letGo = () => {
    if (!isTaken.current) return;
    isTaken.current = false;
    if (isMotionReduced()) y.jump(0);
    else animate(y, 0, SPRING);
  };
  const { offset } = useSwipe({
    direction: isSpread ? 'down' : 'up',
    travel: () => ({ span: SPAN }),
    onPass: () => feedback('pass'),
    onStart: () => {
      y.stop();
      isTaken.current = true;
    },
    onCommit: () => {
      letGo();
      onSpread(!isSpread);
    },
    onCancel: letGo,
  });
  useMotionValueEvent(offset, 'change', (by) => {
    if (isTaken.current) y.set((isSpread ? 1 : -1) * tension(by, PULL));
  });
  return (
    <motion.div style={{ y }} className="flex min-h-0 flex-col">
      {children}
    </motion.div>
  );
}
