import { createElement, Fragment, useSyncExternalStore } from 'react';
import type { Theme } from '../tokens/index.ts';
import { readTheme, writeTheme } from './storage.ts';
import { applyTheme, backgroundOf, schemeOf, themeScript } from './document.ts';

/*
 * The theme an app shows, for the whole page: kept in a cookie and in
 * local storage (see `storage.ts`), put on
 * `<html>` before the first paint by `Script` in the Document's head, and
 * switched with `useTheme`. A change made in one tab, or by another app
 * sharing the cookie, reaches this one when it is next focused or shown,
 * or at once where the browser reports cookie changes.
 *
 * It is plain `createElement`, not JSX, so the generator, which runs these
 * foundations in Node without a build, can still load them.
 */

/**
 * The event every theme on the page hears when one of them switches,
 * with the cookie it keeps the pick in: only the themes kept in the same
 * cookie follow it.
 */
const THEME_CHANGED = 'ui-theme-change';

export type ThemeOptions = {
  /** The cookie, and the local storage key, the pick is kept in. Default: `ui-theme`. */
  readonly cookie?: string;
  /**
   * The domain the cookie belongs to, such as `example.com`, so every
   * app under it shares one pick. On a host outside it, the cookie is
   * the host's alone.
   */
  readonly cookieDomain?: string | undefined;
  /** The theme shown until one is picked. Default: `light`. */
  readonly defaultTheme?: Theme;
};

export type ThemeState = {
  /** The theme shown now. */
  readonly theme: Theme;
  /** Whether it is light or dark. */
  readonly scheme: 'light' | 'dark';
  /** Shows `theme`, keeps it, and tells every other tab and app. */
  readonly setTheme: (theme: Theme) => void;
};

/**
 * An app's theme. Put its `Script` in the Document's head (`document()`
 * does), and read or switch it with `useTheme` anywhere below.
 */
export function createTheme(options: ThemeOptions = {}) {
  const cookie = options.cookie ?? 'ui-theme';
  const fallback = options.defaultTheme ?? 'light';

  let current: Theme = fallback;
  let listening = false;
  const listeners = new Set<() => void>();

  const read = (): Theme => readTheme(cookie, fallback);

  const publish = (theme: Theme, freeze = false): void => {
    current = theme;
    applyTheme(theme, freeze);
    for (const listener of listeners) listener();
  };

  const refresh = (): void => {
    const theme = read();
    if (theme !== current) publish(theme, true);
  };

  // Started by the first component that reads the theme, in the browser
  // only, and kept for the page's life: there is one theme per page.
  const listen = (): void => {
    if (listening || typeof window === 'undefined') return;
    listening = true;
    current = read();
    applyTheme(current);
    window.addEventListener(THEME_CHANGED, (event) => {
      if ((event as CustomEvent<string>).detail === cookie) refresh();
    });
    window.addEventListener('focus', refresh);
    // Another tab's pick, where only local storage keeps it.
    window.addEventListener('storage', (event) => {
      if (event.key === cookie) refresh();
    });
    document.addEventListener('visibilitychange', refresh);
    window.cookieStore?.addEventListener('change', (event) => {
      if (
        [...event.changed, ...event.deleted].some(
          (changed) => changed.name === cookie,
        )
      )
        refresh();
    });
  };

  const subscribe = (listener: () => void): (() => void) => {
    listen();
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  const setTheme = (theme: Theme): void => {
    writeTheme(theme, cookie, options.cookieDomain);
    publish(theme, true);
    window.dispatchEvent(new CustomEvent(THEME_CHANGED, { detail: cookie }));
  };

  /** The theme shown now, and how to switch it. The default on the server. */
  function useTheme(): ThemeState {
    const theme = useSyncExternalStore(
      subscribe,
      () => current,
      () => fallback,
    );
    return { theme, scheme: schemeOf(theme), setTheme };
  }

  /**
   * For the Document's head: puts the kept theme on `<html>` before the
   * body paints. React is told to expect the attribute and the styles it
   * sets, through `suppressHydrationWarning` on `<html>`.
   */
  function Script() {
    return createElement(
      Fragment,
      null,
      createElement('meta', {
        name: 'theme-color',
        content: backgroundOf(fallback),
      }),
      createElement('script', {
        dangerouslySetInnerHTML: { __html: themeScript(cookie, fallback) },
      }),
    );
  }

  return { useTheme, Script };
}

export type AppTheme = ReturnType<typeof createTheme>;
