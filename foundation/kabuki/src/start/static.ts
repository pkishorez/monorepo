import { make, notFound } from './render/index.ts';

/** The app's Static Data and the pages drawn at the build: `export default Start.static(routes, { … })` in `src/static.server.ts`. */
export const Start = {
  /**
   * Each Route's Static Data, and the paths of each Route with params drawn at the build.
   *
   * `prerender: false` keeps a Route and those under it out.
   *
   * @example
   * Start.static(routes, { routes: { 'Blog.Post': { paths, data: ({ slug }) => read(slug) } } });
   */
  static: make,
  /** What a Static Data Effect fails with when nothing is at its path: that page answers 404. */
  notFound,
};

export { makeRenderer, serveCdn } from './render/index.ts';

export type { NotFound, Rendered, Renderer, Statics } from './render/index.ts';
