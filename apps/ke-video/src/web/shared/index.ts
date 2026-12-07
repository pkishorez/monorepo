/*
 * What the server and the browser both run: the pages, each an Actor with
 * a place in the URL and its own work, and the router read from them; and
 * the door the browser's work goes through to `/api`.
 */
export { Api, ApiError, clipOf, mediaOf } from './api/index.ts';
export { AppLive, ListLive, router, VideoLive } from './pages/index.ts';

export type { Outputs } from './api/index.ts';
export type { Filter, Route } from './pages/index.ts';
