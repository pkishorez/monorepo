import { DURATIONS, EASINGS } from '../../ui/foundations/motion/index.ts';
import { THEME_ATTRIBUTE } from '../../ui/foundations/shared/index.ts';
import { THEME_DEFINITIONS } from '../../ui/foundations/tokens/index.ts';
import type { Theme } from '../../ui/foundations/tokens/index.ts';
import { NAMES, runtime } from './runtime.ts';
import type { RuntimeConfig } from './runtime.ts';

export interface ThemeScriptOptions {
  /** The theme shown until one is picked, `light` by default. */
  readonly defaultTheme?: Theme;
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
}: ThemeScriptOptions = {}): string => {
  const config: RuntimeConfig = {
    names: NAMES,
    attribute: THEME_ATTRIBUTE,
    fallback: defaultTheme,
    themes: Object.fromEntries(
      THEME_DEFINITIONS.map((entry) => [
        entry.name,
        [entry.scheme, entry.values.background] as const,
      ]),
    ),
    fade: {
      duration: DURATIONS.find((duration) => duration.title === 'Float')!.ms,
      easing: `cubic-bezier(${EASINGS.find((easing) => easing.name === 'out')!.curve.join(', ')})`,
    },
  };
  return `try{(${runtime.toString()})(${JSON.stringify(config)})}catch(e){}`;
};
