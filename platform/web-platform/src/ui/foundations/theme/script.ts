import { DURATIONS, EASINGS } from '../motion/index.ts';
import { REDUCE_MOTION_ATTRIBUTE, THEME_ATTRIBUTE } from '../shared/index.ts';
import { THEME_DEFINITIONS, THEMES } from '../tokens/index.ts';
import type { Theme } from '../tokens/index.ts';
import { NAMES, runtime } from './runtime.ts';
import type { RuntimeConfig } from './runtime.ts';

const TSX_HELPER = 'const __name=(made)=>made;';

export interface ThemeScriptOptions {
  /** The theme shown until one is picked, `light` by default. */
  readonly defaultTheme?: Theme;
  /**
   * The themes it offers, every one by default.
   *
   * A kept one it does not offer shows `defaultTheme`.
   */
  readonly themes?: ReadonlyArray<Theme>;
  /** Whether a switch fades the whole page, `true` by default. */
  readonly fades?: boolean;
}

/**
 * The script for a page's head, with no React.
 *
 * It puts the kept theme on `<html>` before the body paints, and keeps it
 * in step with the site and with the page's parent frame for the page's
 * life. Put it in a `<script>` as it is.
 */
export const themeScript = ({
  defaultTheme = 'light',
  themes = THEMES,
  fades = true,
}: ThemeScriptOptions = {}): string => {
  const config: RuntimeConfig = {
    names: NAMES,
    attribute: THEME_ATTRIBUTE,
    reduceMotion: REDUCE_MOTION_ATTRIBUTE,
    fallback: defaultTheme,
    themes: Object.fromEntries(
      THEME_DEFINITIONS.filter(
        ({ name }) => name === defaultTheme || themes.includes(name),
      ).map((entry) => [
        entry.name,
        [entry.scheme, entry.values.background] as const,
      ]),
    ),
    fade: fades
      ? {
          duration: DURATIONS.find((duration) => duration.title === 'Float')!
            .ms,
          easing: `cubic-bezier(${EASINGS.find((easing) => easing.name === 'out')!.curve.join(', ')})`,
        }
      : undefined,
  };
  return `try{${TSX_HELPER}(${runtime.toString()})(${JSON.stringify(config)})}catch(e){}`;
};
