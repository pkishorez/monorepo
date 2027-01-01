import { AnimatePresence, motion } from 'motion/react';
import { memo, type ReactNode } from 'react';
import { ARRIVE, GLIDE } from './motion.ts';

export const Swap = memo(function Swap({
  name,
  children = name,
  className = '',
}: {
  name: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <span className={`relative inline-flex ${className}`}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={name}
          {...ARRIVE}
          transition={GLIDE}
          className="inline-flex"
        >
          {children}
        </motion.span>
      </AnimatePresence>
    </span>
  );
});
