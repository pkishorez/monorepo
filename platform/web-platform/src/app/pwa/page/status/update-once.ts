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
