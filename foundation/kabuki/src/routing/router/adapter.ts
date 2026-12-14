import { Context, Layer } from 'effect';

export interface AdapterShape {
  /** Path, search and hash, base included. */
  readonly url: () => string;
  /** The Router's key for the entry shown, from its state; null for one the Router never wrote. */
  readonly key: () => string | null;
  /**
   * Where the entry shown is in the history, counted from the first the app wrote.
   *
   * One the Router never wrote, as an in-page `#anchor` makes, is one after the last it knew.
   */
  readonly index: () => number;
  /** Called when the user moves it, as Back does; never for `push` or `replace`. */
  readonly listen: (changed: () => void) => () => void;
  readonly push: (url: string, key: string) => void;
  readonly replace: (url: string, key: string) => void;
  readonly go: (delta: number) => void;
}

/** Where the app's URL lives: the browser's history, or memory. */
export class Adapter extends Context.Service<Adapter, AdapterShape>()(
  '@kestack/kabuki/routing/Adapter',
) {}

const STATE = '@kestack/kabuki/routing';

interface Kept {
  readonly key: string;
  readonly index: number;
}

const keptIn = (state: unknown): Kept | undefined => {
  const kept = (state as Record<string, unknown> | null | undefined)?.[STATE];
  return kept && typeof kept === 'object' ? (kept as Kept) : undefined;
};

export const keptKey = (): string | null =>
  typeof history === 'undefined' ? null : (keptIn(history.state)?.key ?? null);

export const memoryAdapter = (url = '/'): AdapterShape => {
  const entries: Array<{ url: string; key: string | null }> = [
    { url, key: null },
  ];
  let at = 0;
  const listeners = new Set<() => void>();
  return {
    url: () => entries[at]!.url,
    key: () => entries[at]!.key,
    index: () => at,
    listen: (changed) => {
      listeners.add(changed);
      return () => void listeners.delete(changed);
    },
    push: (url, key) => {
      entries.splice(at + 1, Infinity, { url, key });
      at += 1;
    },
    replace: (url, key) => {
      entries[at] = { url, key };
    },
    go: (delta) => {
      const to = at + delta;
      if (delta === 0 || to < 0 || to >= entries.length) return;
      at = to;
      queueMicrotask(() => {
        for (const changed of listeners) changed();
      });
    },
  };
};

/** The URL in memory, starting at `url`. */
export const memory = (url?: string): Layer.Layer<Adapter> =>
  Layer.sync(Adapter, () => memoryAdapter(url));

/** The browser's own history; the Router restores scroll itself. */
export const browser = (): Layer.Layer<Adapter> =>
  Layer.sync(Adapter, () => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    let last = -1;
    const index = () => {
      const kept = keptIn(history.state);
      if (kept) last = kept.index;
      return kept ? kept.index : last + 1;
    };
    return {
      url: () => `${location.pathname}${location.search}${location.hash}`,
      key: () => keptIn(history.state)?.key ?? null,
      index,
      listen: (changed) => {
        addEventListener('popstate', changed);
        return () => removeEventListener('popstate', changed);
      },
      push: (url, key) => {
        const at = index() + 1;
        history.pushState({ [STATE]: { key, index: at } }, '', url);
        last = at;
      },
      replace: (url, key) => {
        const at = index();
        history.replaceState({ [STATE]: { key, index: at } }, '', url);
        last = at;
      },
      go: (delta) => history.go(delta),
    };
  });
