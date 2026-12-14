// oxlint-disable-next-line no-restricted-imports -- warning once that a View never drew its Outlet can only follow the drawing.
import { memo, Suspense, useEffect, useMemo, useRef } from 'react';
import type { ComponentType, ReactNode } from 'react';
import { Schema } from 'effect';
import { Actor } from '../../core/index.ts';
import type {
  ActorDefinition,
  ActorType,
  AnyActor,
  LiveInstance,
  Needs,
  ProvidesOf,
  Types,
} from '../../core/index.ts';
import { View } from '../../react/index.ts';
import type { ViewOf } from '../../react/index.ts';
import { decodeData } from '../route/index.ts';
import type {
  AnyRouteDefinition,
  DataOf,
  RouteInfo,
  RouteOf,
  Routes,
} from '../route/index.ts';
import {
  keptKey,
  pageStaticData,
  readerOf,
  routerOf,
} from '../router/index.ts';
import type {
  AnyRoute,
  Navigation,
  RouteNode,
  RouterInput,
  RouterModel,
} from '../router/index.ts';
import { useHead, useScroll } from './effects.ts';
import {
  Boundary,
  DefaultError,
  DefaultNotFound,
  FrameContext,
  HereContext,
  ModelContext,
  Outlet,
} from './outlet.tsx';
import type { ErrorProps, Frame, Mounted } from './outlet.tsx';

type Simplify<T> = { [K in keyof T]: T[K] } & {};

type OwnParams<D> = D extends AnyRouteDefinition
  ? {
      readonly [K in keyof D['params']]: D['params'][K] extends Schema.Top
        ? D['params'][K]['Type']
        : never;
    }
  : {};

type OwnQuery<D> = D extends AnyRouteDefinition
  ? Schema.Struct.Type<D['query']>
  : {};

type Kids<D> = D extends AnyRouteDefinition ? D['children'] : {};

/** What a Route's node is handed: every param and query field down to it, decoded, and its own Static Data. */
export interface Match<P, Q, Data> {
  readonly params: P;
  readonly query: Q;
  /** The URL's whole query, without `?`, as written, at or below a Route with `search: 'whole'`; `''` elsewhere. */
  readonly search: string;
  /** Its own Static Data, decoded; `never` for a Route with none. */
  readonly data: Data;
}

type MatchOf<D, P, Q> = Match<
  Simplify<P & OwnParams<D>>,
  Simplify<Q & OwnQuery<D>>,
  DataOf<D>
>;

type LayoutOf<M> = ComponentType<{
  readonly children: ReactNode;
  readonly match: M;
}>;

export interface LooseNode<D, P, Q> {
  readonly view?: { readonly actor: AnyActor };
  readonly props?: (match: MatchOf<D, P, Q>) => unknown;
  readonly input?: (match: MatchOf<D, P, Q>) => unknown;
  readonly layout?: LayoutOf<MatchOf<D, P, Q>>;
  readonly error?: ComponentType<ErrorProps>;
  readonly pending?: ReactNode;
  readonly routes?: LooseTree<
    Kids<D>,
    Simplify<P & OwnParams<D>>,
    Simplify<Q & OwnQuery<D>>
  >;
}

export type LooseTree<C, P, Q> = {
  readonly [K in keyof C]?: LooseNode<C[K], P, Q>;
};

type ActorIn<N> = N extends { readonly view?: infer V }
  ? V extends { readonly actor: infer A }
    ? A
    : never
  : never;

type Wants<A, F extends 'props' | 'input', M> = 0 extends 1 & Types<A>[F]
  ? { readonly [K in F]?: (match: M) => unknown }
  : [Types<A>[F]] extends [void]
    ? { readonly [K in F]?: never }
    : { readonly [K in F]: (match: M) => Types<A>[F] };

type StrictNode<D, P, Q, N> = ([ActorIn<N>] extends [never]
  ? { readonly props?: never; readonly input?: never }
  : 0 extends 1 & Types<ActorIn<N>>['model']
    ? {}
    : Wants<ActorIn<N>, 'props', MatchOf<D, P, Q>> &
        Wants<ActorIn<N>, 'input', MatchOf<D, P, Q>> & {
          readonly layout?: never;
        }) &
  ([keyof Kids<D>] extends [never]
    ? { readonly routes?: never }
    : {
        readonly routes: StrictTree<
          Kids<D>,
          Simplify<P & OwnParams<D>>,
          Simplify<Q & OwnQuery<D>>,
          N extends { readonly routes?: infer T } ? NonNullable<T> : {}
        >;
      });

/** Every Route, and no other key, each node's Props and Input as its Actor declares them. */
export type StrictTree<C, P, Q, T> = {
  readonly [K in keyof C]-?: StrictNode<
    C[K],
    P,
    Q,
    K extends keyof T ? NonNullable<T[K]> : {}
  >;
} & { readonly [K in Exclude<keyof T, keyof C>]: never };

export interface LooseRoot<C> {
  readonly view?: { readonly actor: AnyActor };
  readonly layout?: LayoutOf<Match<{}, {}, never>>;
  readonly notFound?: ComponentType<{ readonly path: string }>;
  readonly error?: ComponentType<ErrorProps>;
  readonly pending?: ReactNode;
  readonly routes: LooseTree<C, {}, {}>;
}

type TakesNothing<A> = (
  [Types<A>['props']] extends [void]
    ? true
    : {} extends Types<A>['props']
      ? true
      : false
) extends true
  ? [Types<A>['input']] extends [void]
    ? true
    : undefined extends Types<A>['input']
      ? true
      : false
  : false;

export type StrictRoot<C, T> = (T extends { readonly view: unknown }
  ? [ActorIn<T>] extends [never]
    ? {}
    : TakesNothing<ActorIn<T>> extends true
      ? { readonly layout?: never }
      : {
          readonly view: "the root View's Actor takes no Props or Input from a Route: make them optional";
        }
  : {}) & {
  readonly routes: StrictTree<
    C,
    {},
    {},
    T extends { readonly routes?: infer R } ? NonNullable<R> : {}
  >;
};

/** The Route definitions of some Routes. */
export type ChildrenIn<R> = R extends { readonly '~children'?: infer C }
  ? NonNullable<C>
  : never;

type NeedsIn<T, Above> = T extends object
  ? | Exclude<Needs<ActorIn<T>>, Above>
    | (T extends { readonly routes: infer R }
        ? {
            [K in keyof R]: NeedsIn<R[K], Above | ProvidesOf<ActorIn<T>>>;
          }[keyof R]
        : never)
  : never;

/** The Messages the Router takes. */
export type RouterMessage =
  | {
      readonly _tag: 'Pushed';
      readonly url: string;
      readonly replace: boolean;
      readonly resetScroll?: boolean;
    }
  | {
      readonly _tag: 'Arrived';
      readonly url: string;
      readonly key: string | null;
    }
  | { readonly _tag: 'Went'; readonly by: number }
  | {
      readonly _tag: 'Loaded';
      readonly url: string;
      readonly value: Schema.Json;
    }
  | {
      readonly _tag: 'NotLoaded';
      readonly url: string;
      readonly message: string;
    }
  | { readonly _tag: 'Retried'; readonly url: string }
  | { readonly _tag: 'Preloading'; readonly urls: ReadonlyArray<string> };

/** The Router Actor of a mounted app: what its tree needs, less what the Router Provides. */
export type RouterOf<N = never> = ActorType<
  'Router',
  RouterInput,
  void,
  RouterModel,
  { readonly _tag: 'Single' },
  RouterMessage,
  { readonly Single: { readonly app: { readonly actor: AnyActor } } },
  N
>;

/** What `Router.mount` gives: the Router's View, to draw or make into an app, with its Routes. */
export type Routed<R, N = never> = ViewOf<RouterOf<N>> & {
  readonly routes: R;
  /**
   * The Router's Input at a URL, with or without the base; the browser's location when none.
   *
   * At the browser's location it keeps the key a load before this one wrote
   * there, so a reload finds its scroll and its history.
   */
  startAt(
    url?: string,
    data?: Readonly<Record<string, Schema.Json>>,
  ): RouterInput;
  /**
   * Load the code of every lazy View on this URL's or Route's chain, and its
   * Static Data unless `data: false`.
   */
  preload(
    to: string | RouteOf<ChildrenIn<R>>,
    options?: { readonly data?: boolean },
  ): Promise<void>;
};

type AnyNode = {
  readonly view?: ViewOf<AnyActor> & { readonly preload?: () => Promise<void> };
  readonly props?: (match: unknown) => unknown;
  readonly input?: (match: unknown) => unknown;
  readonly layout?: ComponentType<{ children: ReactNode; match: unknown }>;
  readonly notFound?: ComponentType<{ readonly path: string }>;
  readonly error?: ComponentType<ErrorProps>;
  readonly pending?: ReactNode;
  readonly routes?: Readonly<Record<string, AnyNode>>;
};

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

const warned = new Set<string>();

const development = () =>
  (globalThis as { process?: { env?: Record<string, string | undefined> } })
    .process?.env?.['NODE_ENV'] !== 'production';

const build = (routes: Routes<any>, tree: AnyNode): Mounted => {
  const node = (
    chain: ReadonlyArray<RouteInfo>,
    written: AnyNode,
    above: ComponentType<ErrorProps>,
  ): Mounted & {
    readonly match: (node: RouteNode) => unknown;
    readonly written: AnyNode;
  } => {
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
      return node([...chain, each], kid, error);
    });
    const slots = Object.fromEntries(
      children.map((kid) => [
        kid.key,
        {
          definition: kid.actor.definition,
          kind: 'while' as const,
          keyed: true,
          keys: (held: { readonly props: unknown }) => {
            const child = (held.props as Routed$).route.child;
            return child?.name === kid.name &&
              (child.data === null || child.data._tag === 'Ready')
              ? [JSON.stringify(child.params)]
              : [];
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
    const match = matcher(chain);
    const Layout = written.layout;
    const base =
      written.view?.actor ??
      Actor.define(`Route:${name || 'App'}`, {}).build({});
    const Draw =
      written.view ??
      View.make(base, (self) =>
        Layout ? (
          <Layout match={match((self.props as Routed$).route)}>
            <Outlet />
          </Layout>
        ) : (
          <Outlet />
        ),
      );
    const self: Mounted = {
      name,
      key: info?.key ?? '',
      actor: derive(base, name, slots as never),
      View: memo(({ instance }: { readonly instance: LiveInstance<any> }) => {
        const drew = useRef(false);
        const here = useMemo(
          () => ({ instance, node: self, drew }),
          [instance],
        );
        const below = (instance.props as Routed$).route.child !== null;
        useEffect(() => {
          if (!below || drew.current || !development() || warned.has(name))
            return;
          warned.add(name);
          console.warn(
            `[@kestack/kabuki/routing] ${name || 'The root'}'s View has a child Route to draw but never drew <Router.Outlet />`,
          );
        }, [below]);
        return (
          <HereContext value={here}>
            <Draw instance={instance} />
          </HereContext>
        );
      }),
      error,
      pending: written.pending ?? null,
      children: new Map(children.map((kid) => [kid.key, kid])),
      preload: () => written.view?.preload?.() ?? Promise.resolve(),
    };
    return { ...self, match, written };
  };
  return node([], tree, tree.error ?? DefaultError);
};

const chainOf = (root: Mounted, route: AnyRoute | null): Array<Mounted> => {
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

/**
 * Joins Routes to Actors: per Route, its View, its Props from the Route, its error View and pending element.
 *
 * Every Route is named, and only those; `props` gives what its Actor declares.
 *
 * @example
 * Router.mount(routes, { view: ShellView, routes: { Home: { view: HomeView } } });
 */
export const mount = <
  R extends Routes<any>,
  const T extends LooseRoot<ChildrenIn<R>>,
>(
  routes: R,
  tree: T & StrictRoot<ChildrenIn<R>, T>,
): Routed<R, Exclude<NeedsIn<T, never>, Navigation>> => {
  const root = build(routes, tree as unknown as AnyNode);
  const NotFound = (tree as unknown as AnyNode).notFound ?? DefaultNotFound;
  const reader = readerOf(routes);
  const preloadViews = (route: AnyRoute | null) =>
    Promise.all(chainOf(root, route).map((each) => each.preload())).then(
      () => {},
    );
  const router = routerOf(routes, { app: root.actor, preload: preloadViews });

  const Frame = ({
    model,
    send,
    app,
  }: {
    readonly model: RouterModel;
    readonly send: Frame['send'];
    readonly app: LiveInstance<any>;
  }) => {
    const latest = useRef(model);
    latest.current = model;
    const frame = useMemo<Frame>(
      () => ({
        routes,
        reader,
        send,
        latest,
        notFound: NotFound,
        preload: (to) => {
          void preloadViews(to).catch(() => {});
          const urls = reader
            .urlsOf(to)
            .filter((url) => !(url in latest.current.data));
          if (urls.length > 0) send({ _tag: 'Preloading', urls });
        },
      }),
      [send],
    );
    const navigating = reader.missing(model).length > 0;
    useHead(routes, model);
    useScroll(model, navigating);
    return (
      <FrameContext value={frame}>
        <ModelContext value={model}>
          <Boundary fallback={root.error}>
            <Suspense fallback={root.pending}>
              <root.View instance={app} />
            </Suspense>
          </Boundary>
        </ModelContext>
      </FrameContext>
    );
  };

  const RouterView = View.make(router, (self) => (
    <Frame
      model={self.model as RouterModel}
      send={self.send as Frame['send']}
      app={self.children.app as LiveInstance<any>}
    />
  ));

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

  return Object.assign(RouterView, {
    routes,
    startAt,
    preload,
    input: () => startAt(),
  }) as never;
};

export type { ErrorProps };
