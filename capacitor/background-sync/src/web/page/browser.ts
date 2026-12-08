import type { Env } from '../outbox/index.ts';

/** What the page needs beyond the outbox: wake-up events and the service worker. */
export interface PageEnv extends Env {
  /** Calls `listener` whenever sending may now work: back online, or the page shown again. */
  readonly watch: (listener: () => void) => void;
  /** The service worker registration, when there is one. */
  readonly registration: () => Promise<Registration | undefined>;
}

/** The part of a ServiceWorkerRegistration this plugin uses; `sync` is missing without Background Sync. */
export interface Registration {
  readonly sync?: { register(tag: string): Promise<void> } | undefined;
}

/** The real browser, for the page. */
export const browserEnv = (): PageEnv => ({
  indexedDB,
  fetch: (input, init) => fetch(input, init),
  locks: typeof navigator.locks === 'undefined' ? undefined : navigator.locks,
  channel:
    typeof BroadcastChannel === 'function'
      ? (name) => new BroadcastChannel(name)
      : undefined,
  online: () => navigator.onLine !== false,
  watch: (listener) => {
    window.addEventListener('online', listener);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') listener();
    });
  },
  registration: async () =>
    'serviceWorker' in navigator
      ? ((await navigator.serviceWorker.getRegistration()) as
          | Registration
          | undefined)
      : undefined,
});
