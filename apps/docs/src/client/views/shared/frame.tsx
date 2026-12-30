import type { ReactNode } from 'react';
import { MotionConfig } from 'motion/react';

export function Frame({ children }: { readonly children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
