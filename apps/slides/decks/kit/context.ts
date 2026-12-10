import { createContext, useContext } from 'react';
import {
  defaultTheme,
  type Shot,
  type SlideState,
  type Theme,
} from './deck.ts';

export type Mode = 'stage' | 'preview' | 'thumb';

export const SlideContext = createContext<SlideState>({
  index: 0,
  step: 0,
  steps: 0,
  active: true,
  direction: 1,
});

export const ThemeContext = createContext<Theme>(defaultTheme);

export const ModeContext = createContext<Mode>('stage');

export const useSlide = () => useContext(SlideContext);

export const useTheme = () => useContext(ThemeContext);

export const useMode = () => useContext(ModeContext);

export const useStep = () => useContext(SlideContext).step;

export const ShotContext = createContext<Shot>({});

/** The World's current shot: every slide's shots up to here, merged. Re-renders when it changes. */
export const useShot = () => useContext(ShotContext);
