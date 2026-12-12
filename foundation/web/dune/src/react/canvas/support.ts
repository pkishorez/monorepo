import { useSyncExternalStore } from 'react';
import { detect, type Api } from '../../core/index.ts';

const never = () => () => {};

export const useApi = (): Api | 'pending' =>
  useSyncExternalStore(never, detect, () => 'pending' as const);

/** How Dune draws here. */
export type DuneSupport = 'canvas' | 'plain' | 'pending';

/**
 * How an <HtmlCanvas> draws in this browser: `canvas`, through its
 * effects; `plain`, its children as plain HTML; or `pending` while
 * rendering on the server and hydrating.
 */
export const useDuneSupport = (): DuneSupport => {
  const api = useApi();
  return api === 'pending' ? 'pending' : api === 'none' ? 'plain' : 'canvas';
};
