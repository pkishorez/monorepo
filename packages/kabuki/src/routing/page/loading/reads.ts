import type { Query } from '../../../query/index.ts';
import type { Place, Value } from '../../route/index.ts';

/*
 * The pages a Route brings, as the Router asks the Query cache for them:
 * each page with a Loader on the Route's path, its Query, and what it is
 * asked with, as the page's own `data.loader` asks.
 */

/** What a page definition is to its reads: the pages under it, and its Query if it has a Loader. */
export interface Paged {
  readonly children: object;
  readonly query?: unknown;
}

/** One page with a Loader on a Route's path: its place, its Query and its args. */
export interface PageRead {
  readonly name: string;
  readonly place: Place;
  readonly query: Query<any, any, any, any>;
  /** What its Query is asked with: every path param down to it, and its own query unless it is static. */
  readonly args: Readonly<Record<string, unknown>>;
}

/** What the Router reads of its definition for the pages of a Route. */
export interface PagesRoutes<Route> {
  readonly root: Paged;
  readonly places: (of: Route) => ReadonlyArray<Place>;
}

/** Every page with a Loader on `route`'s path, from the root down. */
export const readsOn = <Route>(
  routes: PagesRoutes<Route>,
  route: Route,
): ReadonlyArray<PageRead> => {
  const places = routes.places(route);
  const out: Array<PageRead> = [];
  let definition: Paged = routes.root;
  let value = route as unknown as Value | undefined;
  for (const place of places) {
    const below: Paged | undefined =
      value && (definition.children as Record<string, Paged>)[value._tag];
    if (!below) break;
    definition = below;
    if (place.input)
      out.push({
        name: place.name,
        place,
        query: definition.query as Query<any, any, any, any>,
        args: place.params,
      });
    value = value?.['page'] as Value | undefined;
  }
  return out;
};
