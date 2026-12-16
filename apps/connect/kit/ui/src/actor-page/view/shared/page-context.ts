import { createContext } from 'react';
import { type MotionValue, motionValue } from 'motion/react';

export interface PageParts {
  readonly end: HTMLElement | null;
  readonly layers: HTMLElement | null;
  readonly computer: string | null;
  readonly slid: MotionValue<string>;
  readonly scrolled: (under: boolean) => void;
  readonly covered: (covered: boolean) => void;
  readonly chat: { readonly label: string; readonly open: () => void } | null;
}

export const PageContext = createContext<PageParts>({
  end: null,
  layers: null,
  computer: null,
  slid: motionValue('0%'),
  scrolled: () => {},
  covered: () => {},
  chat: null,
});
