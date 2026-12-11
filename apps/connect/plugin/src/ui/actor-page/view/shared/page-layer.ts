import { createContext, type RefObject } from 'react';
import type { MotionValue } from 'motion/react';

export interface PageLayer {
  readonly covered: boolean;
  readonly gone: MotionValue<number>;
  readonly onBack: RefObject<() => void>;
  readonly back: () => void;
}

export const PageLayerContext = createContext<PageLayer | null>(null);
