import { THEME_ATTRIBUTE } from '../shared/index.ts';
import { THEME_DEFINITIONS } from '../tokens/index.ts';
import type { Theme } from '../tokens/index.ts';

/*
 * A theme put on `<html>`: its name in `data-ui-theme`, which every token
 * reads; its color scheme, for the browser's own controls and
 * scrollbars; and its background, on `<html>`, on `<body>` and in the
 * `theme-color` meta, so the page, the overscroll and a phone's browser
 * bar are the theme's color before any stylesheet has loaded. The same
 * steps run twice: in the script in the head, before the first paint,
 * and here, each time the theme changes.
 */

const definition = (theme: Theme) =>
  THEME_DEFINITIONS.find((entry) => entry.name === theme)!;

/** Whether `theme` is light or dark. */
export const schemeOf = (theme: Theme): 'light' | 'dark' =>
  definition(theme).scheme;

/** The color of `theme`'s page, for `<html>` and the `theme-color` meta. */
export const backgroundOf = (theme: Theme): string =>
  definition(theme).values.background;

/**
 * Turns every transition off until the next frame has painted, so a
 * theme change swaps every color at once instead of fading each one at
 * its own pace.
 */
const freezeTransitions = (): (() => void) => {
  const style = document.createElement('style');
  style.textContent = '*,*::before,*::after{transition:none!important}';
  document.head.appendChild(style);
  return () =>
    requestAnimationFrame(() => requestAnimationFrame(() => style.remove()));
};

/** Puts `theme` on `<html>`. `freeze` swaps it with no transition. */
export const applyTheme = (theme: Theme, freeze = false): void => {
  const thaw = freeze ? freezeTransitions() : undefined;
  const root = document.documentElement;
  const background = backgroundOf(theme);
  root.setAttribute(THEME_ATTRIBUTE, theme);
  root.style.colorScheme = schemeOf(theme);
  root.style.backgroundColor = background;
  if (document.body !== null) document.body.style.backgroundColor = background;

  const metas = [
    ...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]'),
  ];
  if (metas.length === 0) {
    metas.push(
      document.head.appendChild(
        Object.assign(document.createElement('meta'), { name: 'theme-color' }),
      ),
    );
  }
  for (const meta of metas) meta.content = background;
  thaw?.();
};

const escapeForRegExp = (text: string): string =>
  text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The script for the head, which does what `applyTheme` does before the
 * body paints: it reads the cookie `cookie`, and falls back to
 * `fallback` when it holds no theme.
 */
export const themeScript = (cookie: string, fallback: Theme): string => {
  const themes = Object.fromEntries(
    THEME_DEFINITIONS.map((entry) => [
      entry.name,
      [entry.scheme, entry.values.background],
    ]),
  );
  return `(function(){try{var t=${JSON.stringify(themes)},m=document.cookie.match(new RegExp(${JSON.stringify(`(?:^|; )${escapeForRegExp(cookie)}=([^;]*)`)})),v=m?decodeURIComponent(m[1]):${JSON.stringify(fallback)};if(!Object.prototype.hasOwnProperty.call(t,v))v=${JSON.stringify(fallback)};var c=t[v],r=document.documentElement;r.setAttribute(${JSON.stringify(THEME_ATTRIBUTE)},v);r.style.colorScheme=c[0];r.style.backgroundColor=c[1];document.querySelectorAll('meta[name="theme-color"]').forEach(function(e){e.setAttribute('content',c[1])})}catch(e){}})()`;
};
