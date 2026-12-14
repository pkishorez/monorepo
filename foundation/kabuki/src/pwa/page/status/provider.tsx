// oxlint-disable-next-line typescript/triple-slash-reference -- a package reading this source does not include virtual.d.ts, which declares the module
/// <reference path="../../build/vite/virtual.d.ts" />
import { Context, Effect, ManagedRuntime } from 'effect';
import {
  createContext,
  type ReactNode,
  useContext,
  // oxlint-disable-next-line no-restricted-imports -- the Service Worker is registered after mount, never while drawing on a server, and let go on unmount.
  useEffect,
  useMemo,
  useState,
} from 'react';
import info from 'virtual:kabuki/pwa/client';
import { type PwaVersion, pwaVersion } from '../head/index.ts';
import {
  clearRuntimeCaches,
  PwaClient,
  PwaStatus,
  useSubscriptionRef,
} from './service/index.ts';

const PwaContext = createContext<PwaClient['Service'] | null>(null);

const UNSUPPORTED = PwaStatus.Unsupported();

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

/**
 * Registers the service worker after mount (never during SSR) and gives
 * `usePwa` its status.
 *
 * Render it once, in the root route.
 */
export const PwaProvider = (props: {
  readonly children?: ReactNode;
}): ReactNode => {
  const [pwa, setPwa] = useState<PwaClient['Service'] | null>(null);

  useEffect(() => {
    const runtime = ManagedRuntime.make(PwaClient.layer(info));
    let mounted = true;
    runtime.context().then(
      (context) => {
        if (!mounted) return;
        built = Context.get(context, PwaClient);
        setPwa(built);
        if (toNewest) Effect.runFork(built.updateToNewest);
      },
      (error: unknown) =>
        console.error('kabuki/pwa: client failed to start', error),
    );
    return () => {
      mounted = false;
      built = null;
      setPwa(null);
      void runtime.dispose();
    };
  }, []);

  return (
    <PwaContext.Provider value={pwa}>{props.children}</PwaContext.Provider>
  );
};

/**
 * The PWA's status with `checkForUpdate` and `applyUpdate`, and the `version`
 * this page runs.
 *
 * `status` is `Unsupported` during SSR and until `PwaProvider` has started;
 * `version` is known from the first render.
 */
export const usePwa = (): {
  readonly status: PwaStatus;
  readonly version: PwaVersion;
  readonly checkForUpdate: () => Promise<void>;
  readonly applyUpdate: () => Promise<void>;
} => {
  const pwa = useContext(PwaContext);
  const status = useSubscriptionRef(pwa?.status, UNSUPPORTED);
  const version = useMemo(pwaVersion, []);
  return useMemo(
    () => ({
      status,
      version,
      checkForUpdate: () =>
        pwa === null
          ? Promise.resolve()
          : Effect.runPromise(pwa.checkForUpdate),
      applyUpdate: () =>
        pwa === null ? Promise.resolve() : Effect.runPromise(pwa.applyUpdate),
    }),
    [status, version, pwa],
  );
};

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
