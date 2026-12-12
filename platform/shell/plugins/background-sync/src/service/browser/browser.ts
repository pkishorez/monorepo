import type { Env } from './outbox/index.ts';

export interface PageEnv extends Env {
  readonly watch: (listener: () => void) => void;
  readonly registration: () => Promise<Registration | undefined>;
}

export interface Registration {
  readonly sync?: { register(tag: string): Promise<void> } | undefined;
}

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
