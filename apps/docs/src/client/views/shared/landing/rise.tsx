import type { ReactNode } from 'react';
import { motion } from 'motion/react';

export function Rise({
  after = 0,
  className,
  children,
}: {
  readonly after?: number;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.6, delay: after, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
