import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  type Colour,
  ON_COLOUR,
  strong,
} from '../../../../shared/colours/index.ts';

export const MOVE = { duration: 0.7, ease: [0.65, 0, 0.35, 1] } as const;

export function Panel({
  className = '',
  children,
}: {
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <div
      className={`rounded-sheet bg-card shadow-popup ring-(length:--hairline) ring-border ${className}`}
    >
      {children}
    </div>
  );
}

export function Chip({
  colour,
  children,
}: {
  readonly colour: Colour;
  readonly children: ReactNode;
}) {
  return (
    <span
      className="inline-flex h-7 items-center rounded-inset px-2.5 text-caption font-medium whitespace-nowrap"
      style={{ background: strong(colour), color: ON_COLOUR }}
    >
      {children}
    </span>
  );
}

export function Swap({
  id,
  className = '',
  children,
}: {
  readonly id: string;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <span className={`grid ${className}`}>
      <AnimatePresence initial={false}>
        <motion.span
          key={id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.35, ease: 'easeInOut' }}
          className="col-start-1 row-start-1 flex items-center gap-2"
        >
          {children}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
