import { Effect, Queue, Stream } from 'effect';
import type { Theme } from '@kestack/connect-host-contract';
import { THEME_ATTRIBUTE } from '@kestack/web-platform/ui/foundations';

const DARK = '(prefers-color-scheme: dark)';

export interface ThemeShown {
  readonly theme: Theme;
  readonly themeName?: string;
}

const schemeOf = (root: HTMLElement): Theme => {
  const scheme = root.style.colorScheme;
  if (scheme !== '') return scheme.includes('dark') ? 'dark' : 'light';
  return globalThis.matchMedia?.(DARK).matches === true ? 'dark' : 'light';
};

const shownOf = (root: HTMLElement): ThemeShown => {
  const name = root.getAttribute(THEME_ATTRIBUTE);
  const theme = schemeOf(root);
  return name === null ? { theme } : { theme, themeName: name };
};

const same = (one: ThemeShown, other: ThemeShown) =>
  one.theme === other.theme && one.themeName === other.themeName;

export const themeHere: Stream.Stream<ThemeShown> = Stream.callback<ThemeShown>(
  (queue) =>
    Effect.acquireRelease(
      Effect.sync(() => {
        const root = document.documentElement;
        const told = () => Queue.offerUnsafe(queue, shownOf(root));
        const watcher = new MutationObserver(told);
        watcher.observe(root, { attributes: true });
        const system = globalThis.matchMedia?.(DARK);
        system?.addEventListener('change', told);
        told();
        return { watcher, system, told };
      }),
      ({ watcher, system, told }) =>
        Effect.sync(() => {
          watcher.disconnect();
          system?.removeEventListener('change', told);
        }),
    ),
).pipe(Stream.changesWith(same));
