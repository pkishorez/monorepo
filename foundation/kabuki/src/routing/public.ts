import {
  Link,
  NotLoaded,
  Outlet,
  mount,
  useBlocker,
  useRouter,
} from './mount/index.ts';
import { define } from './route/index.ts';
import { browser, commands, memory } from './router/index.ts';

export { Route } from './route/index.ts';
export {
  Adapter,
  Navigation,
  StaticData,
  StaticDataError,
} from './router/index.ts';

/** The app's Routes, the Router that moves through them, and how they are drawn. */
export const Router = {
  /**
   * The app's URL tree: its Routes, its base, the root's Metadata and redirects.
   *
   * @example
   * const routes = Router.define({ Home: Route.at('/') }, { base: '/app' });
   */
  define,
  /** Joins the Routes to Actors and Views: the Router's View, to draw or make into an app. */
  mount,
  /** Where a View draws the Route under its own. */
  Outlet,
  /** A link to a Route. */
  Link,
  /** The Router, for a component: the current Route, `navigating`, and moves. */
  useRouter,
  /** Stops a move, Back included, until the user says. */
  useBlocker,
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
