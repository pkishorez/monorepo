import type { Theme } from '../../ui/foundations/tokens/index.ts';
import { THEME_COOKIE } from '../model/model.ts';

/*
 * The one piece of code that keeps a page's theme. It runs from the
 * script in the head, before the body paints, and stays for the page's
 * life:
 *
 * 1. Read   the pick from the cookie, which every app on the site shares,
 *           else the default.
 * 2. Paint  it on `<html>`: the name every token reads, the color scheme
 *           for the browser's own controls, and the background, on the
 *           page and in the `theme-color` meta; and every icon link that
 *           names one file per theme, such as a favicon drawn in each
 *           theme's colours, pointed at the theme's own.
 * 3. Follow a switch on this page, a pick made by another tab or app on
 *           the site, and, in a frame, the theme its parent shows.
 * 4. Pass   every change on to the page's own frames, which follow it
 *           whatever their origin.
 *
 * It is written as one function that uses nothing outside itself, and
 * is shipped as its source text (see `themeScript`), so a page with no
 * bundle and no React, such as one a Worker writes, runs it as it is.
 * Everything it needs comes in `config`.
 *
 * The cookie is kept on the widest domain the browser accepts for this
 * host: browsers refuse a public suffix such as `app`, so on
 * `docs.example.app` it lands on `example.app`, and on `localhost` it
 * stays the host's own.
 *
 * iOS Safari colors its status bar from the page once, and reads it
 * again only when a large opaque fixed layer appears. So there a switch
 * covers the page in the new background for an instant and fades that
 * away, which Safari reads. Not in a frame, which owns no status bar.
 *
 * In a phone app the clock and battery sit over the page, so each paint
 * tells Capacitor's own `SystemBars` whether they go on dark or light.
 * Left alone, they follow the phone's theme and can vanish into the page.
 */

/** The names the runtime and the React side agree on. */
export const NAMES = {
  /** The cookie the pick is kept in. */
  cookie: THEME_COOKIE,
  /** The window event that asks the runtime to switch, with the theme as its detail. */
  switch: 'ui-theme:switch',
  /** The window event that stops an earlier runtime on the same page. */
  stop: 'ui-theme:stop',
  /** The message a page sends its frames: `{ type, theme }`. */
  shown: 'ui-theme',
  /** The message a frame sends its parent, asking for the theme. */
  ask: 'ui-theme:ask',
  /** The attribute on a `<link>` that names its file per theme, with `{theme}` where the theme's name goes: `/favicon-{theme}.svg`. */
  icon: 'data-theme-href',
} as const;

export interface RuntimeConfig {
  readonly names: typeof NAMES;
  /** The attribute on `<html>` that names the theme. */
  readonly attribute: string;
  /** The theme shown until one is picked. */
  readonly fallback: Theme;
  /** Every theme: whether it is light or dark, and its background. */
  readonly themes: Readonly<
    Record<string, readonly ['light' | 'dark', string]>
  >;
  /** How a switch fades in on iOS Safari. */
  readonly fade: { readonly duration: number; readonly easing: string };
}

interface ThemeMessage {
  readonly type?: unknown;
  readonly theme?: unknown;
}

interface NativeApp {
  readonly isNativePlatform?: () => boolean;
  readonly nativePromise?: (
    plugin: string,
    method: string,
    options: { readonly style: 'DARK' | 'LIGHT' },
  ) => Promise<unknown>;
}

export function runtime(config: RuntimeConfig): void {
  const { names, attribute, fallback, themes, fade } = config;
  const root = document.documentElement;
  const framed = window.parent !== window;

  const known = (value: unknown): value is Theme =>
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(themes, value);

  const cookies = (): string[] =>
    document.cookie === '' ? [] : document.cookie.split('; ');

  const inCookie = (): string | undefined => {
    const prefix = `${names.cookie}=`;
    const found = cookies().find((part) => part.startsWith(prefix));
    return found === undefined ? undefined : found.slice(prefix.length);
  };

  const kept = (): Theme => {
    const fromCookie = inCookie();
    return known(fromCookie) ? fromCookie : fallback;
  };

  const sharedDomain = (): string | undefined => {
    const labels = location.hostname.split('.');
    const probe = `${names.cookie}-domain=1`;
    for (let from = labels.length - 2; from >= 0; from -= 1) {
      const domain = labels.slice(from).join('.');
      document.cookie = `${probe}; Domain=${domain}; Path=/; SameSite=Lax`;
      if (cookies().includes(probe)) {
        document.cookie = `${probe}; Domain=${domain}; Path=/; Max-Age=0`;
        return domain;
      }
    }
    return undefined;
  };

  const keep = (theme: Theme): void => {
    const domain = sharedDomain();
    const scope = domain === undefined ? '' : `; Domain=${domain}`;
    const secure = location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${names.cookie}=${theme}; Path=/; Max-Age=31536000; SameSite=Lax${scope}${secure}`;
  };

  const freezeTransitions = (): (() => void) => {
    const style = document.createElement('style');
    style.textContent = '*,*::before,*::after{transition:none!important}';
    document.head.appendChild(style);
    return () =>
      requestAnimationFrame(() => requestAnimationFrame(() => style.remove()));
  };

  const onIOSSafari = (): boolean =>
    typeof CSS !== 'undefined' &&
    CSS.supports?.('-webkit-touch-callout', 'none') === true;

  const fadeIn = (background: string): void => {
    const cover = document.createElement('div');
    cover.setAttribute('aria-hidden', 'true');
    cover.setAttribute('data-theme-curtain', '');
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
      .animate([{ opacity: 1 }, { opacity: 0 }], { ...fade, fill: 'forwards' })
      .finished.then(done, done);
  };

  const pointIcons = (theme: Theme): void => {
    for (const link of document.querySelectorAll<HTMLLinkElement>(
      `link[${names.icon}]`,
    ))
      link.href = link.getAttribute(names.icon)!.replace('{theme}', theme);
  };

  const matchBars = (scheme: 'light' | 'dark'): void => {
    const app = (window as { readonly Capacitor?: NativeApp }).Capacitor;
    if (framed || app?.isNativePlatform?.() !== true) return;
    void app
      .nativePromise?.('SystemBars', 'setStyle', {
        style: scheme === 'dark' ? 'DARK' : 'LIGHT',
      })
      .catch(() => undefined);
  };

  const paint = (theme: Theme, switched: boolean): void => {
    const [scheme, background] = themes[theme]!;
    const thaw = switched ? freezeTransitions() : undefined;
    root.setAttribute(attribute, theme);
    root.style.colorScheme = scheme;
    root.style.backgroundColor = background;
    if (document.body !== null)
      document.body.style.backgroundColor = background;
    const metas = [
      ...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]'),
    ];
    if (metas.length === 0) {
      const meta = document.createElement('meta');
      meta.name = 'theme-color';
      metas.push(document.head.appendChild(meta));
    }
    for (const meta of metas) meta.content = background;
    pointIcons(theme);
    matchBars(scheme);
    if (switched && !framed && document.body !== null && onIOSSafari())
      fadeIn(background);
    thaw?.();
  };

  const frames = (): Window[] =>
    Array.from({ length: window.frames.length }, (_, at) => window.frames[at]!);

  let shown = kept();
  let hosted = false;

  const show = (theme: Theme): void => {
    if (theme === shown) return;
    shown = theme;
    paint(theme, true);
    for (const frame of frames())
      frame.postMessage({ type: names.shown, theme }, '*');
  };

  const refresh = (): void => {
    if (!hosted) show(kept());
  };

  window.dispatchEvent(new Event(names.stop));
  const stopped = new AbortController();
  const on = { signal: stopped.signal };
  window.addEventListener(names.stop, () => stopped.abort(), on);

  paint(shown, false);
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', () => pointIcons(shown), {
      ...on,
      once: true,
    });

  window.addEventListener(
    names.switch,
    (event) => {
      const theme = (event as CustomEvent<unknown>).detail;
      if (!known(theme)) return;
      keep(theme);
      show(theme);
    },
    on,
  );
  window.addEventListener('focus', refresh, on);
  document.addEventListener('visibilitychange', refresh, on);
  window.cookieStore?.addEventListener(
    'change',
    (event) => {
      const changed = [...event.changed, ...event.deleted];
      if (changed.some((cookie) => cookie.name === names.cookie)) refresh();
    },
    on,
  );
  window.addEventListener(
    'message',
    (event: MessageEvent<ThemeMessage | null>) => {
      const message = event.data;
      if (typeof message !== 'object' || message === null) return;
      if (
        message.type === names.shown &&
        framed &&
        event.source === window.parent &&
        known(message.theme)
      ) {
        hosted = true;
        show(message.theme);
      } else if (
        message.type === names.ask &&
        frames().some((frame) => frame === event.source)
      ) {
        (event.source as Window).postMessage(
          { type: names.shown, theme: shown },
          '*',
        );
      }
    },
    on,
  );
  if (framed) window.parent.postMessage({ type: names.ask }, '*');
}
