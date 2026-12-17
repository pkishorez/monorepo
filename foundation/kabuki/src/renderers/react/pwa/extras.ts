import {
  useCallback,
  // oxlint-disable-next-line no-restricted-imports -- an extra's service is built after mount, never while drawing on a server, and only an effect runs then.
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { pwaExtrasHooks } from '../../hooks/pwa.ts';

const hooks = /* @__PURE__ */ pwaExtrasHooks({
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
});

/** The display mode; `'browser'` during SSR and until known. */
export const useDisplayMode = hooks.useDisplayMode;

/** Whether the browser is online; `true` during SSR and until known. */
export const useOnline = hooks.useOnline;

/**
 * Install state with `prompt` and `dismiss`; `Unsupported` during SSR and until
 * known.
 *
 * The browser offers install once, early, so call this (or render
 * `InstallPrompt`) in the root component: that starts listening.
 */
export const useInstall = hooks.useInstall;

/** `null` while unknown or where the Storage API is missing. */
export const useStoragePersistence = hooks.useStoragePersistence;
