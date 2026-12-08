import { useSyncExternalStore } from 'react';
import { detect, type Api } from '../../core/index.ts';

/*
 * Whether this browser can draw HTML into a canvas, asked once per render
 * and the same on the server and while hydrating: `pending` there, since
 * only the browser knows.
 */

const never = () => () => {};

/** Which HTML-in-Canvas API this browser has, for <HtmlCanvas> itself. */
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
