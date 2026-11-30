import { useEffect, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
} from 'motion/react';
import { useSwipe } from '@kestack/use-gesture';

const NARROW = '(max-width: 767px)';
const FOLLOW = 0.5;
const SETTLE = { type: 'spring', duration: 0.35, bounce: 0 } as const;

const watchNarrow = (changed: () => void) => {
  const query = window.matchMedia(NARROW);
  query.addEventListener('change', changed);
  return () => query.removeEventListener('change', changed);
};

const isNarrow = () => window.matchMedia(NARROW).matches;

export function PanelSwipe({
  shown,
  onRight,
  onLeft,
  className,
  children,
}: {
  readonly shown: string;
  readonly onRight: (() => void) | null;
  readonly onLeft: (() => void) | null;
  readonly className: string;
  readonly children: ReactNode;
}) {
  const narrow = useSyncExternalStore(watchNarrow, isNarrow, () => false);
  const x = useMotionValue(0);
  const settle = () => void animate(x, 0, SETTLE);
  const right = useSwipe({
    direction: 'right',
    enabled: narrow && onRight !== null,
    onCommit: () => {
      settle();
      onRight?.();
    },
    onCancel: settle,
  });
  const left = useSwipe({
    direction: 'left',
    enabled: narrow && onLeft !== null,
    onCommit: () => {
      settle();
      onLeft?.();
    },
    onCancel: settle,
  });
  useMotionValueEvent(right.offset, 'change', (offset) => {
    if (offset > 0) x.set(offset * FOLLOW);
  });
  useMotionValueEvent(left.offset, 'change', (offset) => {
    if (offset > 0) x.set(-offset * FOLLOW);
  });
  useEffect(() => {
    void animate(x, 0, SETTLE);
  }, [shown, x]);
  return (
    <motion.div style={{ x }} className={className}>
      {children}
    </motion.div>
  );
}
