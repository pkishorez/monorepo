import { useSyncExternalStore } from 'react';
import { THEME_ATTRIBUTE } from '../../ui/foundations/shared/index.ts';
import {
  THEMES,
  THEME_DEFINITIONS,
  schemeOf,
} from '../../ui/foundations/tokens/index.ts';
import type { Theme } from '../../ui/foundations/tokens/index.ts';
import { themeScript } from '../script/script.ts';
import { NAMES } from '../script/runtime.ts';

/*
 * The theme for React: `Script` puts the runtime in the head, and
 * `useTheme` reads what it put on `<html>` and asks it to switch. Neither
 * touches a cookie or a listener: the runtime keeps the theme, so a page
 * with no React keeps it the same way.
 */

export interface ThemeOptions {
  /** The theme shown until one is picked. Default: `light`. */
  readonly defaultTheme?: Theme;
}

export interface ThemeState {
  /** The theme shown now. */
  readonly theme: Theme;
  /** Whether it is light or dark. */
  readonly scheme: 'light' | 'dark';
  /** Shows `theme`, keeps it, and tells every other tab, app and frame. */
  readonly setTheme: (theme: Theme) => void;
}

const isTheme = (value: unknown): value is Theme =>
  THEMES.includes(value as Theme);

const subscribe = (listener: () => void): (() => void) => {
  const observer = new MutationObserver(listener);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: [THEME_ATTRIBUTE],
  });
  return () => observer.disconnect();
};

const setTheme = (theme: Theme): void => {
  window.dispatchEvent(new CustomEvent(NAMES.switch, { detail: theme }));
};

/**
 * An app's theme. Put its `Script` in the Document's head (`document()`
 * does), and read or switch it with `useTheme` anywhere below.
 */
export function createTheme(options: ThemeOptions = {}) {
  const fallback = options.defaultTheme ?? 'light';
  const script = themeScript({ defaultTheme: fallback });
  const background = THEME_DEFINITIONS.find((entry) => entry.name === fallback)!
    .values.background;

  const shown = (): Theme => {
    const theme = document.documentElement.getAttribute(THEME_ATTRIBUTE);
    return isTheme(theme) ? theme : fallback;
  };

  /** The theme shown now, and how to switch it. The default on the server. */
  function useTheme(): ThemeState {
    const theme = useSyncExternalStore(subscribe, shown, () => fallback);
    return { theme, scheme: schemeOf(theme), setTheme };
  }

  /**
   * For the Document's head: the theme color until the runtime sets it,
   * and the runtime. React is told to expect what it puts on `<html>`,
   * through `suppressHydrationWarning`.
   */
  function Script() {
    return (
      <>
        <meta name="theme-color" content={background} />
        <script dangerouslySetInnerHTML={{ __html: script }} />
      </>
    );
  }

  return { useTheme, Script };
}

export type AppTheme = ReturnType<typeof createTheme>;
