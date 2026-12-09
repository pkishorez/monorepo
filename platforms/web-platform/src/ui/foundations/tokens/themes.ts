import { dark } from './themes/dark.ts';
import { forest } from './themes/forest.ts';
import { light } from './themes/light.ts';
import { midnight } from './themes/midnight.ts';
import { paper } from './themes/paper.ts';

/*
 * Every theme, one file each under `themes/`, in the order a switcher
 * lists them. Adding a theme is a file there and a line here.
 */

export const THEME_DEFINITIONS = [
  light,
  dark,
  paper,
  midnight,
  forest,
] as const;

export type Theme = (typeof THEME_DEFINITIONS)[number]['name'];

/** Every theme's name. */
export const THEMES: ReadonlyArray<Theme> = THEME_DEFINITIONS.map(
  (theme) => theme.name,
);

/** Whether `theme` is light or dark. */
export const schemeOf = (theme: Theme): 'light' | 'dark' =>
  THEME_DEFINITIONS.find((entry) => entry.name === theme)!.scheme;
