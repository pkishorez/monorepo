import { NotLoaded } from './mount/index.ts';
import { define } from './route/index.ts';
import { browser, commands, memory } from './router/index.ts';

export { Route } from './route/index.ts';
export {
  Adapter,
  Navigation,
  StaticData,
  StaticDataError,
} from './router/index.ts';

/**
 * The app's Routes, and the Router that moves through them, with nothing that
 * draws: for Actors, Routes and tests.
 *
 * Each renderer's `Router`, such as `@kestack/kabuki/react/routing`'s, is this
 * one with `mount`, `Outlet` and `Link` added.
 */
export const Router = {
  /**
   * The app's URL tree: its Routes, its base, the root's Metadata and redirects.
   *
   * @example
   * const routes = Router.define({ Home: Route.at('/') }, { base: '/app' });
   */
  define,
  /** The error a Route's error View is handed when its Static Data did not load. */
  NotLoaded,
  /** The URL in memory: the Router's own when no Adapter is given. */
  memory,
  /** The browser's history. */
  browser,
  /** Command: move to a Route, as a new entry. */
  push: commands.push,
  /** Command: put a Route in place of this entry. */
  replace: commands.replace,
  /** Command: Back. */
  back: commands.back,
  /** Command: Forward. */
  forward: commands.forward,
  /** Command: load a Route's lazy Views and Static Data. */
  preload: commands.preload,
};
