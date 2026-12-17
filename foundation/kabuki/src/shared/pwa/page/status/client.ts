// oxlint-disable-next-line typescript/triple-slash-reference -- a package reading this source does not include virtual.d.ts, which declares the module
/// <reference path="../../build/vite/virtual.d.ts" />
import { Context, Effect, ManagedRuntime } from 'effect';
import info from 'virtual:kabuki/pwa/client';
import { clearRuntimeCaches, PwaClient } from './service/index.ts';

let built: PwaClient['Service'] | null = null;
let toNewest = false;

/**
 * Moves the page to the newest build, once per page load, from anywhere: an app
 * calls it when it finds it is older than what it talks to.
 *
 * It checks for a newer build and applies it once it is downloaded, and every
 * open page reloads into it; asked before `PwaProvider` has started, it waits
 * for it. Without a service worker, as in development, it does nothing.
 */
export const updateToNewest = (): void => {
  toNewest = true;
  if (built !== null) Effect.runFork(built.updateToNewest);
};

export type PwaService = PwaClient['Service'];

export const startPwa = (started: (pwa: PwaService) => void): (() => void) => {
  const runtime = ManagedRuntime.make(PwaClient.layer(info));
  let wanted = true;
  runtime.context().then(
    (context) => {
      if (!wanted) return;
      built = Context.get(context, PwaClient);
      started(built);
      if (toNewest) Effect.runFork(built.updateToNewest);
    },
    (error: unknown) =>
      console.error('kabuki/pwa: client failed to start', error),
  );
  return () => {
    wanted = false;
    built = null;
    void runtime.dispose();
  };
};

export const pwaActions = (pwa: PwaService | null) => ({
  checkForUpdate: () =>
    pwa === null ? Promise.resolve() : Effect.runPromise(pwa.checkForUpdate),
  applyUpdate: () =>
    pwa === null ? Promise.resolve() : Effect.runPromise(pwa.applyUpdate),
});

/**
 * Deletes every Runtime Cache.
 *
 * Works outside `PwaProvider` (e.g. in sign-out).
 */
export const clearRuntimeCache = (): Promise<void> =>
  Effect.runPromise(clearRuntimeCaches);

export const UPDATE_ONCE_KEY = 'web-platform/pwa:updated-from';

export interface SessionStore {
  readonly getItem: (key: string) => string | null;
  readonly setItem: (key: string, value: string) => void;
}

const sessionStore = (): SessionStore | null => {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null;
  }
};

/**
 * Claims the one reload into a new build this tab may make from `running`;
 * false when it already tried, so a page that cannot update never loops.
 */
export const claimUpdate = (
  running: string | null,
  store: SessionStore | null = sessionStore(),
): boolean => {
  const from = running ?? 'unknown';
  try {
    if (store === null || store.getItem(UPDATE_ONCE_KEY) === from) return false;
    store.setItem(UPDATE_ONCE_KEY, from);
    return store.getItem(UPDATE_ONCE_KEY) === from;
  } catch {
    return false;
  }
};
