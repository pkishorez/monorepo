import { Schema } from 'effect';
import type { Exactly, Loaders, LoadersOf, RenderMode } from './loader.ts';
import { merge } from './metadata.ts';
import type { Metadata } from './metadata.ts';
import { dotted } from './node.ts';
import type {
  AnyNode,
  Children,
  Codec,
  LoaderNames,
  NameOf,
  NotFound,
  Place,
  PlaceData,
  PlaceSchema,
  PlacesOf,
  Read,
  Redirects,
  RouteOf,
  StaticNames,
  Tree,
  Value,
} from './node.ts';
import { allPlaces, pathsOf, placesOn } from './places.ts';
import { decodeSegment, fit, match, write } from './url.ts';
import { levelSchema, pick } from './values.ts';

const metadataOf = (
  children: Children,
  value: Value | undefined,
  data: PlaceData,
  at: ReadonlyArray<string> = [],
): Metadata => {
  if (!value) return {};
  const node = children[value._tag];
  if (!node) return {};
  const here = [...at, value._tag];
  const own =
    typeof node.metadata === 'function'
      ? node.metadata(
          { ...pick(node.params, value), ...pick(node.search, value) },
          data[dotted(here)],
        )
      : (node.metadata ?? {});
  const below = metadataOf(
    node.children,
    value.page as Value | undefined,
    data,
    here,
  );
  return merge(own, below);
};

const checkPaths = (children: Children) => {
  const seen = new Map<string, string>();
  for (const [name, path] of pathsOf(children)) {
    const shape = path.replace(/:[^/]+/g, ':');
    const before = seen.get(shape);
    if (
      before !== undefined &&
      !name.startsWith(`${before}.`) &&
      !before.startsWith(`${name}.`)
    )
      throw new Error(
        `[@kestack/kabuki/routing] ${before} and ${name} are both at ${path}: a URL must name one place`,
      );
    if (before === undefined) seen.set(shape, name);
  }
};

export type RoutesOptions<C, D> = {
  readonly redirect?: Redirects<C, D>;
  readonly metadata?: Metadata;
  readonly notFound?: Metadata;
  readonly render?: RenderMode;
  readonly staleTime?: number;
};

export interface RoutesApi<C> {
  readonly route: Codec<RouteOf<C>>;
  readonly place: Codec<NameOf<C>>;
  readonly NotFound: (args: { readonly path: string }) => NotFound;
  readonly read: (url: string) => Read<RouteOf<C>>;
  readonly path: (route: RouteOf<C>) => string;
  readonly paths: () => Readonly<Record<string, string>>;
  readonly metadata: (of: RouteOf<C> | string, data?: PlaceData) => Metadata;
  readonly places: (of: RouteOf<C> | string) => ReadonlyArray<Place<NameOf<C>>>;
  readonly every: ReadonlyArray<PlaceSchema<NameOf<C>>>;
  readonly render: RenderMode;
  readonly rootMetadata: Metadata;
  readonly loaders: <
    const L extends Partial<LoadersOf<PlacesOf<C>, RouteOf<C>>>,
  >(
    loaders: Exactly<L, LoaderNames<C>> &
      Partial<LoadersOf<PlacesOf<C>, RouteOf<C>>>,
  ) => Loaders<L, StaticNames<C>>;
  readonly children: C;
}

export const routesOf = <C extends object, D>(
  children: C,
  options: RoutesOptions<C, D> = {},
): Tree<C, RouteOf<C>, {}> & RoutesApi<C> => {
  type Route = RouteOf<C>;
  const nodes = children as Children;
  checkPaths(nodes);
  const ctors = constructors(nodes) as Tree<C, Route, {}>;
  const redirects = Object.entries(
    (options.redirect ?? {}) as Readonly<
      Record<
        string,
        (routes: Tree<C, Route, {}>, params: Record<string, string>) => Route
      >
    >,
  ).map(([from, to]) => ({ template: from.split('/').filter(Boolean), to }));
  const read = (url: string): Read<Route> => {
    const { pathname, search } = new URL(url, 'http://route');
    const parts = pathname.split('/').filter(Boolean).map(decodeSegment);
    const notFound = { _tag: 'NotFound', path: pathname } as Route;
    if (parts.some((part) => part === undefined))
      return { _tag: 'At', route: notFound };
    const rest = parts as Array<string>;
    for (const { template, to } of redirects) {
      if (template.length !== rest.length) continue;
      const params = fit(template, rest);
      if (params) return { _tag: 'Redirect', route: to(ctors, params) };
    }
    const found = match(nodes, rest, new URLSearchParams(search));
    return { _tag: 'At', route: (found as Route | undefined) ?? notFound };
  };
  const pathOf = (route: Route): string => {
    const value = route as Value;
    if (value._tag === 'NotFound') return String(value.path);
    const out = { segments: [] as Array<string>, query: new URLSearchParams() };
    write(nodes, value, out);
    const query = out.query.toString();
    return `/${out.segments.join('/')}${query ? `?${query}` : ''}`;
  };
  const routeOf = (of: Route | string) =>
    (typeof of === 'string' ? read(of).route : of) as Value;
  const render = options.render ?? 'static';
  const every = allPlaces(nodes, options.staleTime, [], {}, render);
  const names = every.map((place) => place.name);
  const staleTimes = new Map(
    every.map((place) => [place.name, place.staleTime]),
  );
  const api: RoutesApi<C> = {
    route: levelSchema(nodes, true) as Codec<Route>,
    place: (names.length > 0
      ? Schema.Literals(names as [string, ...Array<string>])
      : Schema.Never) as unknown as Codec<NameOf<C>>,
    NotFound: ({ path }) => ({ _tag: 'NotFound', path }),
    read,
    path: pathOf,
    paths: () => Object.fromEntries(pathsOf(nodes)),
    metadata: (of, data = {}) => {
      const value = routeOf(of);
      return merge(
        options.metadata ?? {},
        value._tag === 'NotFound'
          ? (options.notFound ?? {})
          : metadataOf(nodes, value, data),
      );
    },
    places: (of) => {
      const value = routeOf(of);
      return (
        value._tag === 'NotFound'
          ? []
          : placesOn(nodes, value, staleTimes, render)
      ) as ReadonlyArray<Place<NameOf<C>>>;
    },
    every: every as ReadonlyArray<PlaceSchema<NameOf<C>>>,
    render,
    rootMetadata: options.metadata ?? {},
    loaders: ((loaders: unknown) => loaders) as RoutesApi<C>['loaders'],
    children,
  };
  return Object.assign(ctors, api);
};

const constructors = (children: Children) => {
  const build = (
    layer: Children,
    at: ReadonlyArray<string>,
    wrap: (value: Value, args: Record<string, unknown>) => Value,
  ): Record<string, unknown> =>
    Object.fromEntries(
      Object.entries(layer).map(([tag, node]: [string, AnyNode]) => {
        const here = [...at, tag];
        const own = (args: Record<string, unknown>) => ({
          _tag: tag,
          ...pick(node.params, args as Value),
          ...pick(node.search, args as Value),
        });
        const make = (args: Record<string, unknown> = {}) =>
          wrap(own(args), args);
        return [
          tag,
          Object.assign(make, {
            at: here,
            ...(node.input ? { loader: node.input } : {}),
            ...build(node.children, here, (value, args) =>
              wrap({ ...own(args), page: value }, args),
            ),
          }),
        ];
      }),
    );
  return build(children, [], (value) => value);
};
