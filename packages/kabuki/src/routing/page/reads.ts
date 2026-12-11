import type { Query } from '../../query/index.ts';
import type { Place, Value } from './route/index.ts';

interface Paged {
  readonly children: object;
  readonly query?: unknown;
}

export interface PageRead {
  readonly name: string;
  readonly place: Place;
  readonly query: Query<any, any, any, any>;
  readonly args: Readonly<Record<string, unknown>>;
}

export interface PagesRoutes<Route> {
  readonly root: Paged;
  readonly places: (of: Route) => ReadonlyArray<Place>;
}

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
