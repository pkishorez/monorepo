import { useEffect, useState } from 'react';
import {
  ABOUT_QUERY,
  UI_LOADED_ATTRIBUTE,
  UI_UPDATE_ATTRIBUTE,
  UiUpdate,
} from '@kestack/connect-protocol/forward';

interface StorageManagerish {
  readonly estimate?: () => Promise<{ readonly usage?: number }>;
  readonly persisted?: () => Promise<boolean>;
  readonly persist?: () => Promise<boolean>;
}

const storage = (): StorageManagerish | undefined =>
  (globalThis.navigator as { readonly storage?: StorageManagerish } | undefined)
    ?.storage;

export const estimateOffered = (): boolean =>
  typeof storage()?.estimate === 'function';

export const estimateHere = async (): Promise<number | null> => {
  const found = storage();
  if (typeof found?.estimate !== 'function') return null;
  try {
    const { usage } = await found.estimate.call(found);
    return typeof usage === 'number' ? usage : null;
  } catch {
    return null;
  }
};

export const persistedHere = async (): Promise<boolean | null> => {
  const found = storage();
  if (typeof found?.persisted !== 'function') return null;
  try {
    return await found.persisted.call(found);
  } catch {
    return null;
  }
};

export const persistHere = async (): Promise<boolean> => {
  const found = storage();
  if (typeof found?.persist !== 'function') return false;
  try {
    return await found.persist.call(found);
  } catch {
    return false;
  }
};

const isUpdate = (value: string | null): value is UiUpdate =>
  value !== null && UiUpdate.literals.some((each) => each === value);

export interface ShellVersion {
  readonly loaded: string | null;
  readonly update: UiUpdate | null;
}

const readShell = (): ShellVersion => {
  const root = globalThis.document?.documentElement;
  const update = root?.getAttribute(UI_UPDATE_ATTRIBUTE) ?? null;
  return {
    loaded: root?.getAttribute(UI_LOADED_ATTRIBUTE) ?? null,
    update: isUpdate(update) ? update : null,
  };
};

export function useShellVersion(): ShellVersion {
  const [shell, setShell] = useState(readShell);
  useEffect(() => {
    const root = globalThis.document?.documentElement;
    if (root === undefined || typeof MutationObserver === 'undefined') return;
    const watch = new MutationObserver(() => setShell(readShell()));
    watch.observe(root, {
      attributes: true,
      attributeFilter: [UI_LOADED_ATTRIBUTE, UI_UPDATE_ATTRIBUTE],
    });
    return () => watch.disconnect();
  }, []);
  return shell;
}

export const aboutAsked = (): boolean => {
  const at = globalThis.location;
  if (at === undefined) return false;
  return new URL(at.href).searchParams.has(ABOUT_QUERY);
};

export const forgetAboutAsked = () => {
  const at = globalThis.location;
  if (at === undefined || !aboutAsked()) return;
  const url = new URL(at.href);
  url.searchParams.delete(ABOUT_QUERY);
  globalThis.history?.replaceState(globalThis.history.state, '', url.href);
};
