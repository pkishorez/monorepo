export { THEME_COLORS, THEME_COOKIE } from '../../theme/model/index.ts';

export type Theme = 'light' | 'dark';

export const DEFAULT_THEME: Theme = 'dark';
export const THEME_CHANGED = 'kui-theme-change';

export const isTheme = (value: unknown): value is Theme =>
  value === 'light' || value === 'dark';
