import { useSyncExternalStore } from 'react';
import { THEME_ATTRIBUTE } from '../shared/index.ts';
import { THEME_DEFINITIONS, schemeOf } from '../tokens/index.ts';
import type { Theme } from '../tokens/index.ts';
import { isTheme } from './model.ts';
import { themeScript } from './script.ts';
import { NAMES } from './runtime.ts';

export interface ThemeOptions {
  /** The theme shown until one is picked, `light` by default. */
  readonly defaultTheme?: Theme;
  /**
   * The themes the app offers, every one by default.
   *
   * A kept one it does not offer shows `defaultTheme`.
   */
  readonly themes?: ReadonlyArray<Theme>;
  /**
   * Whether a switch fades the whole page, `true` by default.
   *
   * Pass `false` for a page that draws the change itself.
   */
  readonly fades?: boolean;
}

export interface ThemeState {
  /** The theme shown now. */
  readonly theme: Theme;
  /** Whether it is light or dark. */
  readonly scheme: 'light' | 'dark';
  /** Shows `theme`, keeps it, and tells every other tab, app and frame. */
  readonly setTheme: (theme: Theme) => void;
}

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
 * An app's theme.
 *
 * Put its `Script` in the Document's head (`document()` does), and read or
 * switch it with `useTheme` anywhere below.
 */
export function createTheme(options: ThemeOptions = {}) {
  const fallback = options.defaultTheme ?? 'light';
  const script = themeScript({
    defaultTheme: fallback,
    fades: options.fades ?? true,
    ...(options.themes && { themes: options.themes }),
  });
  const background = THEME_DEFINITIONS.find((entry) => entry.name === fallback)!
    .values.background;

  const shown = (): Theme => {
    const theme = document.documentElement.getAttribute(THEME_ATTRIBUTE);
    return isTheme(theme) ? theme : fallback;
  };

  function useTheme(): ThemeState {
    const theme = useSyncExternalStore(subscribe, shown, () => fallback);
    return { theme, scheme: schemeOf(theme), setTheme };
  }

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
