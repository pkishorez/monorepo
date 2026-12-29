import { dark } from './themes/dark.ts';
import { light } from './themes/light.ts';
import { paper } from './themes/paper.ts';

export const THEME_DEFINITIONS = [light, dark, paper] as const;

export type Theme = (typeof THEME_DEFINITIONS)[number]['name'];

/** Every theme's name. */
export const THEMES: ReadonlyArray<Theme> = THEME_DEFINITIONS.map(
  (theme) => theme.name,
);

/** Whether `theme` is light or dark. */
export const schemeOf = (theme: Theme): 'light' | 'dark' =>
  THEME_DEFINITIONS.find((entry) => entry.name === theme)!.scheme;
