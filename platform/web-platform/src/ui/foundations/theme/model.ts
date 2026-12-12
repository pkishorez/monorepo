import { THEMES } from '../tokens/index.ts';
import type { Theme } from '../tokens/index.ts';

/** The cookie every app on the site keeps the pick in. */
export const THEME_COOKIE = 'kui-theme';

export const DEFAULT_THEME = 'dark' satisfies Theme;

export const isTheme = (value: unknown): value is Theme =>
  THEMES.includes(value as Theme);

/** The theme kept in a `Cookie` header, else `fallback`, dark by default. */
export const themeFromCookies = (
  cookies: string | null | undefined,
  fallback: Theme = DEFAULT_THEME,
): Theme => {
  for (const part of (cookies ?? '').split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name !== THEME_COOKIE) continue;
    const value = decodeURIComponent(rest.join('='));
    return isTheme(value) ? value : fallback;
  }
  return fallback;
};
