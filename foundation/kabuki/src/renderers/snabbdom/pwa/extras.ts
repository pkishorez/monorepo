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
import { partOf } from '../view/index.ts';
import type { Self } from '../view/index.ts';
import { readRef, serviceIn } from './service.ts';

/** The display mode; `'browser'` on a server and until known. */
export const readDisplayMode = (self: Self): DisplayModeValue => {
  const part = partOf(self);
  return readRef(part, serviceIn(part, displayMode)?.mode, 'browser');
};

/** Whether the browser is online; `true` on a server and until known. */
export const isOnline = (self: Self): boolean => {
  const part = partOf(self);
  return readRef(part, serviceIn(part, online)?.online, true);
};

const UNSUPPORTED = InstallState.Unsupported();

/**
 * Install state with `prompt` and `dismiss`; `Unsupported` on a server and
 * until known.
 *
 * The browser offers install once, early, so read this in the root View: that
 * starts listening.
 */
export const readInstall = (
  self: Self,
): {
  readonly state: InstallState;
  readonly prompt: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
  readonly dismiss: () => void;
} => {
  const part = partOf(self);
  const service = serviceIn(part, install);
  return {
    state: readRef(part, service?.state, UNSUPPORTED),
    ...installActions(service),
  };
};

/** `persisted` is `null` while unknown or where the Storage API is missing. */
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
  const part = partOf(self);
  const service = serviceIn(part, storagePersistence);
  const known = part.keep('persisted', (): { now: boolean | null } => ({
    now: null,
  }));
  const { persisted, persist, estimate } = storageActions(service);
  const tell = (value: boolean | null) => {
    known.now = value;
    part.drawAgain();
    return value;
  };
  if (service) part.once('persisted?', () => void persisted().then(tell));
  return {
    persisted: known.now,
    persist: async () => tell(await persist()),
    estimate,
  };
};
