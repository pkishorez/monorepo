import { DURATIONS, EASINGS } from '../motion/index.ts';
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
 *
 * iOS 26 Safari is the exception the steps above don't reach. It ignores
 * `theme-color`, and colors its status bar from the page once, reading
 * it again only when a large opaque fixed layer appears: a new
 * background on `<html>` alone leaves the bar the old theme's color
 * until something like a drawer opens. So there a switch covers the page
 * in the new background for an instant and fades that away, which Safari
 * reads, and which shows as the new theme fading in. Every other browser
 * switches at once, as before.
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

/** Whether this is iOS Safari: the one browser that knows `-webkit-touch-callout`. */
const onIOSSafari = (): boolean =>
  typeof CSS !== 'undefined' &&
  CSS.supports?.('-webkit-touch-callout', 'none') === true;

const FADE = {
  duration: DURATIONS.find((duration) => duration.title === 'Float')!.ms,
  easing: `cubic-bezier(${EASINGS.find((easing) => easing.name === 'out')!.curve.join(', ')})`,
};

/**
 * Covers the page in `background`, then fades the cover away, so iOS
 * Safari colors its status bar from the theme now on the page. A Web
 * Animation, so the switch's freeze on CSS transitions leaves it be.
 * The fade is opacity alone, so it stays under reduced motion.
 */
const fadeIn = (background: string): void => {
  const cover = document.createElement('div');
  cover.setAttribute('aria-hidden', 'true');
  cover.setAttribute('data-theme-curtain', '');
  // A manual popover: the browser's top layer puts it over everything,
  // naming no layer, and it holds nothing still under it.
  cover.setAttribute('popover', 'manual');
  Object.assign(cover.style, {
    position: 'fixed',
    inset: '0',
    width: '100%',
    height: '100%',
    maxWidth: 'none',
    maxHeight: 'none',
    margin: '0',
    padding: '0',
    border: '0',
    pointerEvents: 'none',
    background,
  });
  document.body.appendChild(cover);
  cover.showPopover?.();
  const done = (): void => {
    cover.remove();
  };
  if (typeof cover.animate !== 'function') return done();
  cover
    .animate([{ opacity: 1 }, { opacity: 0 }], { ...FADE, fill: 'forwards' })
    .finished.then(done, done);
};

/**
 * Puts `theme` on `<html>`. `freeze` swaps it with no transition, as a
 * switch the reader made, which on iOS Safari also fades it in.
 */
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
  if (freeze && document.body !== null && onIOSSafari()) fadeIn(background);
  thaw?.();
};

const escapeForRegExp = (text: string): string =>
  text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The script for the head, which does what `applyTheme` does before the
 * body paints: it reads the cookie `cookie`, then local storage under the
 * same name, and falls back to `fallback` when neither holds a theme.
 */
export const themeScript = (cookie: string, fallback: Theme): string => {
  const themes = Object.fromEntries(
    THEME_DEFINITIONS.map((entry) => [
      entry.name,
      [entry.scheme, entry.values.background],
    ]),
  );
  const has = 'Object.prototype.hasOwnProperty.call(t,v)';
  return `(function(){try{var t=${JSON.stringify(themes)},m=document.cookie.match(new RegExp(${JSON.stringify(`(?:^|; )${escapeForRegExp(cookie)}=([^;]*)`)})),v=m?decodeURIComponent(m[1]):null;if(!${has}){v=null;try{v=localStorage.getItem(${JSON.stringify(cookie)})}catch(e){}}if(!${has})v=${JSON.stringify(fallback)};var c=t[v],r=document.documentElement;r.setAttribute(${JSON.stringify(THEME_ATTRIBUTE)},v);r.style.colorScheme=c[0];r.style.backgroundColor=c[1];document.querySelectorAll('meta[name="theme-color"]').forEach(function(e){e.setAttribute('content',c[1])})}catch(e){}})()`;
};
