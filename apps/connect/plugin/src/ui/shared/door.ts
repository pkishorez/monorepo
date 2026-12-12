import type { DoorFetch } from '../services/host/contract/index.js';

export const doorUrl = (path: string) =>
  new URL(path, globalThis.location?.href ?? 'http://localhost/').href;

export const directFetch: DoorFetch = (path, init) =>
  globalThis.fetch(doorUrl(path), { ...init, credentials: 'include' });

const ANY_DOOR = 'http://door.invalid';

export const viaDoor = (fetch: DoorFetch): typeof globalThis.fetch =>
  ((input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(
      input instanceof Request ? input.url : String(input),
      ANY_DOOR,
    );
    return fetch(`${url.pathname}${url.search}`, init);
  }) as typeof globalThis.fetch;

export const doorRpcUrl = (path: string) => `${ANY_DOOR}${path}`;
