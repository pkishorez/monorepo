import { THEMES } from '../../ui/foundations/tokens/index.ts';
import type { Theme } from '../../ui/foundations/tokens/index.ts';

/** The cookie every app on the site keeps the pick in. */
export const THEME_COOKIE = 'kui-theme';

/** The theme an app shows until one is picked, unless it names another. */
export const DEFAULT_THEME = 'dark' satisfies Theme;

/**
 * The light and dark backgrounds as hex, for what reads no `oklch`: the
 * manifest, and the deprecated UI's own theme.
 */
export const THEME_COLORS = { light: '#ffffff', dark: '#0a0a0a' } as const;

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
