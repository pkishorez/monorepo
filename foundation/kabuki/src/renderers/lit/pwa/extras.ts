import {
  displayMode,
  InstallState,
  install,
  installActions,
  online,
  storageActions,
  storagePersistence,
} from '../../../shared/pwa/page/index.ts';
import type { DisplayModeValue } from '../../../shared/pwa/page/index.ts';
import type { Follow, Self } from '../view/index.ts';
import { pageValue, readRef, readService } from './value.ts';

/** The display mode; `'browser'` on a server and until known. */
export const readDisplayMode = (self: Self): DisplayModeValue =>
  readRef(self, readService(self, displayMode)?.mode, 'browser');

/** Whether the browser is online; `true` on a server and until known. */
export const isOnline = (self: Self): boolean =>
  readRef(self, readService(self, online)?.online, true);

const UNSUPPORTED = InstallState.Unsupported();

/**
 * Install state with `prompt` and `dismiss`; `Unsupported` on a server and
 * until known.
 *
 * The browser offers install once, early, so read it in the root's View: that
 * starts listening.
 */
export const readInstall = (
  self: Self,
): {
  readonly state: InstallState;
  readonly prompt: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
  readonly dismiss: () => void;
} => {
  const service = readService(self, install);
  return {
    state: readRef(self, service?.state, UNSUPPORTED),
    ...installActions(service),
  };
};

const persisted = pageValue<boolean | null>(null);

const asking: Follow = (changed) => {
  const leave = persisted.follow(changed);
  void storageActions(storagePersistence.now()).persisted().then(persisted.set);
  return leave;
};

/** Persistent storage; `persisted` is `null` while unknown or where the Storage API is missing. */
export const readStoragePersistence = (
  self: Self,
): {
  readonly persisted: boolean | null;
  readonly persist: () => Promise<boolean | null>;
  readonly estimate: () => Promise<{
    readonly usage: number;
    readonly quota: number;
  } | null>;
} => {
  const service = readService(self, storagePersistence);
  const { persist, estimate } = storageActions(service);
  return {
    persisted: service
      ? self.place.read([asking], persisted.now, () => null)
      : null,
    persist: async () => {
      const value = await persist();
      persisted.set(value);
      return value;
    },
    estimate,
  };
};
