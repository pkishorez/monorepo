import { Effect, Queue, Stream } from 'effect';
import type { Theme } from '@kestack/connect-host-contract';

const DARK = '(prefers-color-scheme: dark)';

const themeOf = (root: HTMLElement): Theme => {
  const scheme = root.style.colorScheme;
  if (scheme !== '') return scheme.includes('dark') ? 'dark' : 'light';
  return globalThis.matchMedia?.(DARK).matches === true ? 'dark' : 'light';
};

export const themeHere: Stream.Stream<Theme> = Stream.callback<Theme>((queue) =>
  Effect.acquireRelease(
    Effect.sync(() => {
      const root = document.documentElement;
      const told = () => Queue.offerUnsafe(queue, themeOf(root));
      const watcher = new MutationObserver(told);
      watcher.observe(root, { attributes: true });
      told();
      return watcher;
    }),
    (watcher) => Effect.sync(() => watcher.disconnect()),
  ),
).pipe(Stream.changes);
