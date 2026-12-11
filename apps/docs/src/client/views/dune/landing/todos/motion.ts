import { useReducedMotion, type Transition } from 'motion/react';

export const ENTER = [0.23, 1, 0.32, 1] as const;
export const MOVE = [0.77, 0, 0.175, 1] as const;
export const GLIDE = { type: 'spring', duration: 0.3, bounce: 0 } as const;

export const ENTER_S = 0.24;
export const EXIT_S = 0.18;
export const STAGGER_S = 0.035;
export const STAGGER_MAX = 8;
export const TRAVEL = 40;

export const DRAWN = { onUpdate: () => {} } as const;

const INSTANT: Transition = { duration: 0 };

export const useTransition = () => {
  const still = useReducedMotion();
  return (transition: Transition): Transition => (still ? INSTANT : transition);
};
