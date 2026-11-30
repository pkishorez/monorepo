import { useEffect } from 'react';
import type { ReactNode } from 'react';
import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
} from 'motion/react';
import { useRouter } from '@kestack/kabuki/routing';
import { useSwipe } from '@kestack/use-gesture';

const FOLLOW = 0.4;
const SETTLE = { type: 'spring', duration: 0.35, bounce: 0 } as const;

export function PageSwipe({
  home,
  children,
}: {
  readonly home: boolean;
  readonly children: ReactNode;
}) {
  const { canGoBack, canGoForward, back, forward, href } = useRouter();
  const x = useMotionValue(0);
  const settle = () => void animate(x, 0, SETTLE);
  const backward = useSwipe({
    direction: 'right',
    enabled: !home && canGoBack,
    onCommit: () => {
      settle();
      back();
    },
    onCancel: settle,
  });
  const ahead = useSwipe({
    direction: 'left',
    enabled: canGoForward,
    onCommit: () => {
      settle();
      forward();
    },
    onCancel: settle,
  });
  useMotionValueEvent(backward.offset, 'change', (offset) => {
    if (offset > 0) x.set(offset * FOLLOW);
  });
  useMotionValueEvent(ahead.offset, 'change', (offset) => {
    if (offset > 0) x.set(-offset * FOLLOW);
  });
  useEffect(() => {
    void animate(x, 0, SETTLE);
  }, [href, x]);
  return (
    <motion.div style={{ x }} className="flex min-w-0 flex-1 flex-col">
      {children}
    </motion.div>
  );
}
