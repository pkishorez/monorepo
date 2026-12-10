/** Where a page keeps, for this tab's session, the build it last tried to update from. */
export const UPDATE_ONCE_KEY = 'web-platform/pwa:updated-from';

/** The part of `sessionStorage` the guard reads and writes. */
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
 * Whether a page on build `running` may take a waiting update on its own,
 * and if so, records that it did: at most once per build per tab session.
 * If the page comes back on the same build, the update did not take (the
 * waiting worker never activated), so it is not tried again; reloading
 * would only bring the same page back, again and again. A page that cannot
 * keep the record never updates on its own, for the same reason.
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
