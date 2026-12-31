import type { ReactNode } from 'react';
import { MotionConfig } from 'motion/react';
import { GestureProvider } from '@kestack/use-gesture';

export function Frame({ children }: { readonly children: ReactNode }) {
  return (
    <GestureProvider>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </GestureProvider>
  );
}
