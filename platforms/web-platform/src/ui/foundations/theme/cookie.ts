import { THEMES } from '../tokens/index.ts';
import type { Theme } from '../tokens/index.ts';

/*
 * Where the theme a person picked is kept: a cookie, so the script in the
 * head can read it before the first paint, and every app on the same
 * domain can share it. A static page is cached for everyone, so the
 * theme is read in the browser, never drawn by the server.
 */

/** Whether `value` names one of the themes. */
export const isTheme = (value: unknown): value is Theme =>
  THEMES.includes(value as Theme);

/** The theme kept in `cookies` under `name`, or `fallback` when none is. */
export const themeFromCookies = (
  cookies: string | null | undefined,
  name: string,
  fallback: Theme,
): Theme => {
  for (const part of (cookies ?? '').split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key !== name) continue;
    const value = decodeURIComponent(rest.join('='));
    return isTheme(value) ? value : fallback;
  }
  return fallback;
};

/**
 * Keeps `theme` for a year. With `domain`, and on a host inside it, the
 * cookie is the whole domain's, so its other apps read the same pick.
 */
export const writeThemeCookie = (
  theme: Theme,
  name: string,
  domain?: string,
): void => {
  const shared = domain?.replace(/^\./, '').trim();
  const scope =
    shared &&
    (location.hostname === shared || location.hostname.endsWith(`.${shared}`))
      ? `; Domain=${shared}`
      : '';
  const secure = location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${theme}; Path=/; Max-Age=31536000; SameSite=Lax${scope}${secure}`;
};
