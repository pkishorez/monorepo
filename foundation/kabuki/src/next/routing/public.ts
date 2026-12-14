import { define } from './route/index.ts';

export { Route } from './route/index.ts';

/** The app's Routes, and the Router that moves through them. */
export const Router = {
  /**
   * The app's URL tree: its Routes, its base, the root's Metadata and redirects.
   *
   * @example
   * const routes = Router.define({ Home: Route.at('/') }, { base: '/app' });
   */
  define,
};
