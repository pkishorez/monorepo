import { motion, useReducedMotion } from 'motion/react';
import type { ReactNode } from 'react';

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

export function Reveal({ children }: { readonly children: ReactNode }) {
  const reduced = useReducedMotion() === true;
  const hidden = reduced ? { opacity: 0 } : { opacity: 0, height: 0 };
  return (
    <motion.div
      initial={hidden}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ ...hidden, transition: { duration: 0.15, ease: EASE_OUT } }}
      transition={{ duration: 0.22, ease: EASE_OUT }}
      className="overflow-hidden"
    >
      {children}
    </motion.div>
  );
}
