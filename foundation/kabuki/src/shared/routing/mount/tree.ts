import { Schema } from 'effect';
import { Actor } from '../../../core/index.ts';
import type { ActorDefinition, AnyActor } from '../../../core/index.ts';
import type { AnyView } from '../../app/index.ts';
import { decodeData } from '../route/index.ts';
import type { RouteInfo, Routes } from '../route/index.ts';
import {
  keptKey,
  pageStaticData,
  readerOf,
  routerOf,
} from '../router/index.ts';
import type {
  AnyRoute,
  RouteNode,
  RouterActor,
  RouterInput,
} from '../router/index.ts';
import type { Match, MountedRoutes, TreeParts } from './types.ts';

export interface Written<Parts extends TreeParts> {
  readonly view?: AnyView<AnyActor> & {
    readonly preload?: () => Promise<void>;
  };
  readonly props?: (match: unknown) => unknown;
  readonly input?: (match: unknown) => unknown;
  readonly layout?: Parts['layout'];
  readonly notFound?: Parts['notFound'];
  readonly error?: Parts['error'];
  readonly pending?: Parts['pending'];
  readonly routes?: Readonly<Record<string, Written<Parts>>>;
}

export interface Joined<Parts extends TreeParts, V> {
  readonly name: string;
  readonly key: string;
  readonly actor: AnyActor;
  readonly written: Written<Parts>;
  readonly match: (node: RouteNode) => Match<unknown, unknown, unknown>;
  readonly error: Parts['error'];
  readonly pending: Parts['pending'] | undefined;
  readonly children: ReadonlyMap<string, Mounted<Parts, V>>;
  readonly preload: () => Promise<void>;
}

export interface Mounted<Parts extends TreeParts, V> extends Joined<Parts, V> {
  readonly view: V;
}

export interface MountedTree<Parts extends TreeParts, V> {
  readonly routes: Routes<any>;
  readonly root: Mounted<Parts, V>;
  readonly router: RouterActor;
  readonly reader: ReturnType<typeof readerOf>;
  readonly preloadViews: (route: AnyRoute | null) => Promise<void>;
  readonly own: MountedRoutes<any> & { readonly input: () => RouterInput };
}

const ORIGIN = Symbol.for('@kestack/kabuki/origin');

type Routed$ = { readonly route: RouteNode };

const withoutRoute = (value: unknown) => {
  const { route: _route, ...rest } = (value ?? {}) as Record<string, unknown>;
  return rest;
};

const derive = (
  actor: AnyActor,
  name: string,
  slots: Readonly<
    Record<string, NonNullable<ActorDefinition['children'][string]>[string]>
  >,
): AnyActor => {
  const definition = actor.definition;
  for (const slot of Object.keys(slots ?? {}))
    for (const state of definition.states)
      if (definition.children[state]?.[slot])
        throw new Error(
          `[@kestack/kabuki/routing] Router.mount: ${definition.name} already has a Child named ${slot}, the slot of Route ${name ? `${name}.` : ''}${slot}`,
        );
  const { props: check } = definition.check;
  const { props: encoding } = definition.encoding;
  const derived: ActorDefinition & { readonly [ORIGIN]: ActorDefinition } = {
    ...definition,
    check: {
      ...definition.check,
      props: (value, what) => check(withoutRoute(value), what),
    },
    encoding: {
      ...definition.encoding,
      props: {
        encode: (value) => ({
          ...(encoding.encode(withoutRoute(value)) as object),
          route: (value as Routed$).route,
        }),
        decode: (value) => ({
          ...(encoding.decode(withoutRoute(value)) as object),
          route: (value as Routed$).route,
        }),
      },
    },
    children: Object.fromEntries(
      definition.states.map((state) => [
        state,
        { ...definition.children[state], ...slots },
      ]),
    ),
    lasting: [...definition.lasting, ...Object.keys(slots)],
    [ORIGIN]:
      (definition as { [ORIGIN]?: ActorDefinition })[ORIGIN] ?? definition,
  };
  return Object.create(actor, { definition: { value: derived } }) as AnyActor;
};

const matcher = (chain: ReadonlyArray<RouteInfo>) => {
  const own = chain.at(-1);
  const decoder = (fields: ReadonlyArray<Schema.Struct.Fields>) =>
    Schema.decodeUnknownSync(
      Schema.Struct(Object.assign({}, ...fields)) as unknown as Schema.Codec<
        unknown,
        unknown
      >,
    );
  const params = decoder(chain.map((info) => info.definition.params));
  const query = decoder(chain.map((info) => info.definition.query));
  const made = new WeakMap<RouteNode, Match<unknown, unknown, unknown>>();
  return (node: RouteNode) => {
    let match = made.get(node);
    if (!match)
      made.set(
        node,
        (match = {
          params: params(node.params),
          query: query(node.query),
          search: node.search,
          data:
            node.data?._tag === 'Ready' && own?.data
              ? decodeData(own.data, node.data.value)
              : undefined,
        }),
      );
    return match;
  };
};

const build = <Parts extends TreeParts, V>(
  routes: Routes<any>,
  tree: Written<Parts>,
  defaultError: Parts['error'],
  viewOf: (route: Joined<Parts, V>) => V,
): Mounted<Parts, V> => {
  const join = (
    chain: ReadonlyArray<RouteInfo>,
    written: Written<Parts>,
    above: Parts['error'],
  ): Mounted<Parts, V> => {
    const info = chain.at(-1);
    const name = info?.name ?? '';
    const error = written.error ?? above;
    const under = routes.list.filter(
      (each) => each.parent === (info ? info.name : null),
    );
    for (const key of Object.keys(written.routes ?? {}))
      if (!under.some((each) => each.key === key))
        throw new Error(
          `[@kestack/kabuki/routing] Router.mount: ${name ? `${name}.` : ''}${key} is not a Route`,
        );
    const children = under.map((each) => {
      const kid = written.routes?.[each.key];
      if (!kid)
        throw new Error(
          `[@kestack/kabuki/routing] Router.mount: Route ${each.name} has no node`,
        );
      return join([...chain, each], kid, error);
    });
    const slots = Object.fromEntries(
      children.map((kid) => [
        kid.key,
        {
          definition: kid.actor.definition,
          kind: 'while' as const,
          keyed: true,
          lists: (held: { readonly props: unknown }) => {
            const child = (held.props as Routed$).route.child;
            const ready =
              child?.name === kid.name &&
              (child.data === null || child.data._tag === 'Ready');
            return { keys: ready ? [JSON.stringify(child.params)] : [] };
          },
          input: (held: { readonly props: unknown }) =>
            kid.written.input?.(
              kid.match((held.props as Routed$).route.child!),
            ),
          props: (held: { readonly props: unknown }) => {
            const child = (held.props as Routed$).route.child!;
            return {
              ...(kid.written.props?.(kid.match(child)) as object),
              route: child,
            };
          },
          handsProps: true,
          emits: {},
        },
      ]),
    );
    const base =
      written.view?.actor ??
      Actor.define(`Route:${name || 'App'}`, {}).build({});
    const route: Joined<Parts, V> = {
      name,
      key: info?.key ?? '',
      actor: derive(base, name, slots as never),
      written,
      match: matcher(chain),
      error,
      pending: written.pending,
      children: new Map(children.map((kid) => [kid.key, kid])),
      preload: () => written.view?.preload?.() ?? Promise.resolve(),
    };
    return { ...route, view: viewOf(route) };
  };
  return join([], tree, tree.error ?? defaultError);
};

const chainOf = <Parts extends TreeParts, V>(
  root: Mounted<Parts, V>,
  route: AnyRoute | null,
): Array<Mounted<Parts, V>> => {
  const chain = [root];
  for (
    let at = route;
    at;
    at = (at as { child?: AnyRoute | null }).child ?? null
  ) {
    const next = chain.at(-1)!.children.get(at._tag);
    if (!next) break;
    chain.push(next);
  }
  return chain;
};

const here = () =>
  typeof location === 'undefined'
    ? '/'
    : `${location.pathname}${location.search}${location.hash}`;

export const mountRoutes = <Parts extends TreeParts, V>(
  routes: Routes<any>,
  tree: Written<Parts>,
  defaultError: Parts['error'],
  viewOf: (route: Joined<Parts, V>) => V,
): MountedTree<Parts, V> => {
  const root = build(routes, tree, defaultError, viewOf);
  const reader = readerOf(routes);
  const preloadViews = (route: AnyRoute | null) =>
    Promise.all(chainOf(root, route).map((each) => each.preload())).then(
      () => {},
    );
  const router = routerOf(routes, { app: root.actor, preload: preloadViews });

  const startAt = (
    url?: string,
    data?: Readonly<Record<string, Schema.Json>>,
  ): RouterInput => {
    const at = here();
    const key = url === undefined || url === at ? keptKey() : null;
    return {
      url: url ?? at,
      ...(key === null ? {} : { key }),
      ...(data ? { data } : {}),
    };
  };

  const preload = async (
    to: string | AnyRoute,
    { data = true }: { readonly data?: boolean } = {},
  ) => {
    let route: AnyRoute | null;
    if (typeof to === 'string') {
      const read = routes.read(to);
      route =
        read._tag === 'Found'
          ? read.route
          : read._tag === 'Redirect'
            ? read.to
            : null;
    } else route = to;
    if (data && route && typeof fetch !== 'undefined') {
      const loader = pageStaticData();
      for (const url of reader.urlsOf(route)) loader.preload(url);
    }
    await preloadViews(route);
  };

  return {
    routes,
    root,
    router,
    reader,
    preloadViews,
    own: {
      routes,
      startAt,
      preload: preload as MountedRoutes<any>['preload'],
      input: () => startAt(),
    },
  };
};
