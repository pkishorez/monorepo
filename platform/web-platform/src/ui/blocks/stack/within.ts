import { createContext, useContext, type RefObject } from 'react';
import type { MotionValue } from 'motion/react';
import type { ForwardSwipeCome } from '@kestack/use-gesture/types';
import type { StackWide } from './styles.ts';

export type Next = 'none' | 'kept' | 'open';

export interface Sheet {
  readonly drawIn: (by: number) => void;
  readonly comeIn: (come: ForwardSwipeCome) => void;
}

export interface Surroundings {
  readonly isWide: boolean;
  readonly wide: StackWide;
  readonly over: HTMLElement | null;
  readonly gone: MotionValue<number>;
  readonly next: Next;
  readonly setNext: (next: Next) => void;
  readonly sheet: RefObject<Sheet | null>;
  readonly returnsTo: RefObject<Element | null>;
}

export const Over = createContext<HTMLElement | null>(null);

export const Within = createContext<Surroundings | null>(null);

export function useWithin(part: string) {
  const within = useContext(Within);
  if (within === null) throw new Error(`A ${part} goes in a Stack.`);
  return within;
}
