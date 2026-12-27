import { createContext, type RefObject } from 'react';
import type { MotionValue } from 'motion/react';
import type { Layout } from './layout.ts';

export interface Surroundings {
  readonly layout: Layout;
  readonly front: number;
  readonly count: number;
  readonly isMeasured: boolean;
  readonly isEdged: boolean;
  readonly showNewest: () => void;
  readonly leaves: RefObject<Map<number, () => void>>;
  readonly open: (level: number) => () => void;
  readonly isPlaced: () => boolean;
  readonly level: number;
  readonly left: MotionValue<number>;
  readonly target: number;
}

export const Around = createContext<Surroundings | null>(null);
