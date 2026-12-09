import { THEMES } from '../tokens/index.ts';
import type { Theme } from '../tokens/index.ts';

/*
 * Where the theme a person picked is kept: in a cookie and in local
 * storage, both under the same name, and read back in that order.
 *
 * The cookie comes first, because every app on the same domain shares
 * it: a pick made in one shows in the others. Local storage is the copy
 * that always sticks. Inside a Capacitor app the page's origin is
 * `capacitor://localhost`, where the web view keeps no cookies at all,
 * so there the pick lives in local storage alone. Both are read by the
 * script in the head before the first paint, so neither flashes the
 * wrong theme. A static page is cached for everyone, so the theme is
 * read in the browser, never drawn by the server.
 */

/** Whether `value` names one of the themes. */
export const isTheme = (value: unknown): value is Theme =>
  THEMES.includes(value as Theme);

/** The theme kept in `cookies` under `name`, or `undefined` when none is. */
const themeInCookies = (
  cookies: string | null | undefined,
  name: string,
): Theme | undefined => {
  for (const part of (cookies ?? '').split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key !== name) continue;
    const value = decodeURIComponent(rest.join('='));
    return isTheme(value) ? value : undefined;
  }
  return undefined;
};

/** The theme kept in `cookies` under `name`, or `fallback` when none is. */
export const themeFromCookies = (
  cookies: string | null | undefined,
  name: string,
  fallback: Theme,
): Theme => themeInCookies(cookies, name) ?? fallback;

/** The theme in local storage under `name`; `undefined` too where storage is blocked. */
const themeInStorage = (name: string): Theme | undefined => {
  try {
    const value = localStorage.getItem(name);
    return isTheme(value) ? value : undefined;
  } catch {
    return undefined;
  }
};

/** The kept theme: the cookie's, else local storage's, else `fallback`. */
export const readTheme = (name: string, fallback: Theme): Theme =>
  themeInCookies(document.cookie, name) ?? themeInStorage(name) ?? fallback;

/**
 * Keeps `theme` in both places, the cookie for a year. With `domain`, and
 * on a host inside it, the cookie is the whole domain's, so its other
 * apps read the same pick.
 */
export const writeTheme = (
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
  try {
    localStorage.setItem(name, theme);
  } catch {
    // Blocked storage: the cookie alone keeps it.
  }
};
