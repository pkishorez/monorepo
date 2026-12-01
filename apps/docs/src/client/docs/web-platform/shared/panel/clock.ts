import { useSyncExternalStore } from 'react';

/*
 * The time the demos count back from: read once in the browser, the
 * first time a demo asks, and `null` while the server draws the page, so
 * a time drawn there never differs from the one the browser draws.
 */

let read: number | null = null;

const subscribe = () => () => {};

/** Now, in ms since the epoch, or `null` on the server. */
export const useClock = (): number | null =>
  useSyncExternalStore(
    subscribe,
    () => (read ??= Date.now()),
    () => null,
  );
