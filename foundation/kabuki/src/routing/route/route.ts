import { Schema } from 'effect';
import { merge } from './metadata.ts';
import type { Metadata } from './metadata.ts';
import type {
  AnyRouteDefinition,
  Children,
  DataFile,
  Read,
  RouteDefinition,
  RouteEncoded,
  RouteInfo,
  RouteOf,
  RouteOptions,
  RouterOptions,
  Routes,
  SearchOption,
  Unique,
} from './types.ts';
import {
  bySpecificity,
  checkSplat,
  dataUrl,
  decodeSegment,
  fit,
  normaliseBase,
  pathOf,
  segmentsOf,
  shapeOf,
  valueAt,
  withoutBase,
  write,
  written,
} from './url.ts';
import type { Level, Value } from './url.ts';

const fail = (message: string): never => {
  throw new Error(`[@kestack/kabuki/routing] ${message}`);
};

const at = <
  const Path extends string,
  const P extends Readonly<Record<string, Schema.Codec<any, string>>> = {},
  const Q extends Schema.Struct.Fields = {},
  D extends Schema.Top = never,
  const Ch extends Children = {},
  const S extends SearchOption = undefined,
>(
  path: Path,
  options: RouteOptions<Path, P, Q, D, Ch, S> = {},
): RouteDefinition<
  Path,
  NoInfer<P>,
  NoInfer<Q>,
  NoInfer<D>,
  NoInfer<Ch>,
  NoInfer<S>
> => {
  const names = segmentsOf(path).flatMap((segment) =>
    segment.kind === 'static' ? [] : [segment.name],
  );
  const given: Readonly<Record<string, Schema.Codec<any, string>>> =
    options.params ?? {};
  for (const name of Object.keys(given))
    if (!names.includes(name)) fail(`${path} has no param ${name}`);
  const query: Schema.Struct.Fields = options.query ?? {};
  for (const name of Object.keys(query))
    if (names.includes(name))
      fail(`${path} names ${name} as a param and a query field`);
  const definition: AnyRouteDefinition = {
    path,
    params: Object.fromEntries(
      names.map((name) => [name, given[name] ?? Schema.String]),
    ),
    query,
    search: options.search,
    data: options.data,
    metadata: options.metadata,
    children: options.children ?? {},
  };
  return definition as RouteDefinition<Path, P, Q, D, Ch, S>;
};

/** Writes Routes: one typed place each in the app's URL tree. */
export const Route = {
  /**
   * One Route at a path: `/projects/:id`, a child's path relative to its parent's.
   *
   * @example
   * Route.at('/projects/:id', { params: { id: Schema.FiniteFromString } })
   */
  at,
};

const ownNames = (definition: AnyRouteDefinition) => [
  ...Object.keys(definition.params),
  ...Object.keys(definition.query),
];

const compile = (
  children: Children,
  parent: Level | null,
  into: Array<Level>,
): Readonly<Record<string, Level>> =>
  Object.fromEntries(
    Object.entries(children).map(([key, definition]) => {
      const name = parent ? `${parent.name}.${key}` : key;
      if (!/^[A-Z][A-Za-z0-9]*$/.test(key))
        fail(`${name}: a Route's key is PascalCase`);
      const own = segmentsOf(definition.path);
      if (parent && own.length === 0)
        fail(
          `${name} is at /: a child is never at its parent's path, the parent is its own index`,
        );
      const pattern = [...(parent?.pattern ?? []), ...own];
      checkSplat(name, pattern);
      const level: { -readonly [K in keyof Level]: Level[K] } = {
        name,
        key,
        parent,
        definition,
        own,
        pattern,
        params: Schema.Struct(definition.params) as unknown as Level['params'],
        children: {},
      };
      into.push(level);
      level.children = compile(definition.children, level, into);
      return [key, level];
    }),
  );

const check = (levels: ReadonlyArray<Level>) => {
  const shapes = new Map<string, string>();
  for (const level of levels) {
    const shape = shapeOf(level.pattern);
    const before = shapes.get(shape);
    if (before)
      fail(`${before} and ${level.name} are both at ${written(level.pattern)}`);
    shapes.set(shape, level.name);
    const names: Array<string> = [];
    for (let up: Level | null = level; up; up = up.parent)
      names.push(...ownNames(up.definition));
    const twice = names.find((name, index) => names.indexOf(name) !== index);
    if (twice)
      fail(`${level.name} names ${twice} twice on its way from the root`);
  }
};

const unionOf = (levels: Readonly<Record<string, Level>>): Schema.Top => {
  const members = Object.values(levels).map((level) =>
    Schema.Struct({
      _tag: Schema.Literal(level.key),
      params: level.params,
      query: Schema.Struct(level.definition.query),
      ...(level.definition.search === 'whole' && { search: Schema.String }),
      child:
        Object.keys(level.children).length > 0
          ? Schema.NullOr(unionOf(level.children))
          : Schema.Null,
    }),
  );
  return members.length > 0 ? Schema.Union(members) : Schema.Never;
};

const infoOf = (level: Level): RouteInfo => ({
  name: level.name,
  key: level.key,
  parent: level.parent?.name ?? null,
  pattern: written(level.pattern),
  params: level.pattern.flatMap((segment) =>
    segment.kind === 'static' ? [] : [segment.name],
  ),
  hasData: level.definition.data !== undefined,
  data: level.definition.data,
  metadata: level.definition.metadata,
  definition: level.definition,
});

const pick = (
  keys: ReadonlyArray<string>,
  args: Readonly<Record<string, unknown>>,
) =>
  Object.fromEntries(
    keys
      .filter((key) => args[key] !== undefined)
      .map((key) => [key, args[key]]),
  );

type Args = Readonly<Record<string, unknown>>;

const searchOf = (level: Level, query: Args): string =>
  new URLSearchParams(
    Object.entries(
      Schema.encodeUnknownSync(
        Schema.Struct(level.definition.query) as unknown as Schema.Codec<
          unknown,
          Readonly<Record<string, string | undefined>>
        >,
      )(query),
    ).flatMap(([key, value]) => (value === undefined ? [] : [[key, value]])),
  ).toString();

const makersOf = (
  levels: Readonly<Record<string, Level>>,
  wrap: (value: Value, args: Args) => Value,
): Record<string, unknown> =>
  Object.fromEntries(
    Object.values(levels).map((level) => {
      const own = (args: Args, child: Value | null): Value => ({
        _tag: level.key,
        params: pick(Object.keys(level.definition.params), args),
        query: pick(Object.keys(level.definition.query), args),
        ...(level.definition.search === 'whole' && {
          search:
            typeof args['search'] === 'string'
              ? args['search']
              : searchOf(
                  level,
                  pick(Object.keys(level.definition.query), args),
                ),
        }),
        child,
      });
      const make = (args: Args = {}) => wrap(own(args, null), args);
      return [
        level.key,
        Object.assign(
          make,
          { info: infoOf(level) },
          makersOf(level.children, (child, args) =>
            wrap(own(args, child), args),
          ),
        ),
      ];
    }),
  );

const origin = 'http://kabuki.invalid';

const decodedData = new WeakMap<
  Schema.Top,
  WeakMap<object, { value: unknown }>
>();

export const decodeData = (schema: Schema.Top, json: unknown): unknown => {
  if (json === undefined) return undefined;
  const kept =
    typeof json === 'object' && json !== null
      ? decodedData.get(schema)?.get(json)
      : undefined;
  if (kept) return kept.value;
  const exit = Schema.decodeUnknownExit(
    schema as Schema.Codec<unknown, unknown>,
  )(json);
  const value = exit._tag === 'Success' ? exit.value : undefined;
  if (typeof json === 'object' && json !== null) {
    const bySchema = decodedData.get(schema) ?? new WeakMap();
    bySchema.set(json, { value });
    decodedData.set(schema, bySchema);
  }
  return value;
};

export const define = <const C extends Children, const R = {}>(
  children: Unique<C>,
  options: RouterOptions<C, R> = {},
): Routes<C> => {
  type Route = RouteOf<C>;
  const base = normaliseBase(options.base);
  const list: Array<Level> = [];
  const levels = compile(children as Children, null, list);
  check(list);
  const byMatch = [...list].sort((a, b) => bySpecificity(a.pattern, b.pattern));
  const schema = unionOf(levels) as unknown as Schema.Codec<
    Route,
    RouteEncoded
  >;
  const encode = Schema.encodeUnknownSync(schema);
  const makers = makersOf(levels, (value) => value);
  const redirects = Object.entries(
    (options.redirect ?? {}) as Readonly<
      Record<string, (routes: unknown, params: Record<string, string>) => Route>
    >,
  )
    .map(([from, to]) => ({ pattern: segmentsOf(from), to }))
    .sort((a, b) => bySpecificity(a.pattern, b.pattern));

  const read = (url: string): Read<C> => {
    const { pathname, search } = url.startsWith('/')
      ? new URL(`${origin}${url}`)
      : new URL(url, origin);
    const app = withoutBase(base, pathname);
    const raw = app.split('/').slice(1);
    const parts = raw.filter(Boolean).map(decodeSegment);
    if (parts.some((part) => part === undefined))
      return { _tag: 'NotFound', path: app };
    const rest = parts as Array<string>;
    for (const redirect of redirects) {
      const params = fit(redirect.pattern, rest);
      if (params) return { _tag: 'Redirect', to: redirect.to(makers, params) };
    }
    const query = new URLSearchParams(search);
    for (const level of byMatch) {
      const found = fit(level.pattern, rest);
      const value = found && valueAt(level, found, query, search.slice(1));
      if (!value) continue;
      const route = value as unknown as Route;
      const canonical = write(levels, encode(route));
      const same =
        (app === '/' || raw.every(Boolean)) &&
        JSON.stringify(canonical.segments) === JSON.stringify(rest) &&
        (canonical.search === undefined
          ? JSON.stringify(canonical.query) === JSON.stringify([...query])
          : canonical.search === search.slice(1));
      return same
        ? { _tag: 'Found', route, path: `${base}${pathOf(canonical)}` }
        : { _tag: 'Redirect', to: route };
    }
    return { _tag: 'NotFound', path: app };
  };

  const chain = (route: Route) => {
    const out: Array<{ level: Level; value: Value; url: string | undefined }> =
      [];
    let value: Value | null = route as unknown as Value;
    write(levels, encode(route), (level, segments) => {
      out.push({
        level,
        value: value!,
        url: level.definition.data ? dataUrl(base, segments) : undefined,
      });
      value = value!.child;
    });
    return out;
  };

  const metadataOf = (
    route: Route | null,
    data: (url: string) => unknown,
  ): Metadata => {
    const root = options.metadata ?? {};
    if (!route) return merge(root, options.notFound ?? {});
    return chain(route).reduce((above, { level, value, url }) => {
      const said = level.definition.metadata;
      const own =
        typeof said === 'function'
          ? said({
              params: value.params,
              query: value.query,
              data:
                url && level.definition.data
                  ? decodeData(level.definition.data, data(url))
                  : undefined,
            })
          : (said ?? {});
      return merge(above, own);
    }, root);
  };

  return Object.assign(makers, {
    schema,
    base,
    read,
    path: (route: Route, { hash }: { readonly hash?: string } = {}) => {
      const fragment = hash?.replace(/^#/, '');
      return `${base}${pathOf(write(levels, encode(route)))}${fragment ? `#${fragment}` : ''}`;
    },
    list: list.map(infoOf),
    dataOf: (route: Route): ReadonlyArray<DataFile> =>
      chain(route).flatMap(({ level, url }) =>
        url ? [{ name: level.name, url }] : [],
      ),
    rootMetadata: options.metadata ?? {},
    metadata: metadataOf,
  }) as unknown as Routes<C>;
};
