import {
  createContext,
  use,
  useCallback,
  // oxlint-disable-next-line no-restricted-imports -- the Service Worker starts after mount, never while drawing on a server.
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import type { PwaService } from '../../../shared/pwa/page/index.ts';
import { pwaHooks } from '../../hooks/pwa.ts';

export const PwaContext = createContext<PwaService | null>(null);

const hooks = pwaHooks({
  useCallback,
  useEffect,
  useMemo,
  useProvidedPwa: () => use(PwaContext),
  useState,
  useSyncExternalStore,
});

export const useStartedPwa = hooks.useStartedPwa;

/**
 * The PWA's status with `checkForUpdate` and `applyUpdate`, and the `version`
 * this page runs.
 *
 * `status` is `Unsupported` during SSR and until `PwaProvider` has started;
 * `version` is known from the first render.
 */
export const usePwa = hooks.usePwa;
