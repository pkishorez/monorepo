const KEY = 'web-platform:install-dismissed-at';
const REMEMBER_MS = 30 * 24 * 60 * 60 * 1000;

const whenStorageWorks = <A>(use: (storage: Storage) => A, otherwise: A): A => {
  try {
    return use(localStorage);
  } catch {
    return otherwise;
  }
};

export const dismissedRecently = (now = Date.now()): boolean =>
  whenStorageWorks((storage) => {
    const at = Number(storage.getItem(KEY));
    return at > 0 && now - at < REMEMBER_MS;
  }, false);

export const rememberDismissal = (now = Date.now()): void =>
  whenStorageWorks((storage) => storage.setItem(KEY, String(now)), undefined);
