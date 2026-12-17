import type { Schema } from 'effect';
import type {
  ActorType,
  AnyActor,
  Needs,
  ProvidesOf,
  Types,
} from '../../../core/index.ts';
import type { AnyRouteDefinition, DataOf, RouteOf } from '../route/index.ts';
import type { RouterInput, RouterModel } from '../router/index.ts';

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
  /** The URL's whole query, without `?`, as written: the fields no Route declares too. */
  readonly search: string;
  /** Its own Static Data, decoded; `never` for a Route with none. */
  readonly data: Data;
}

type MatchOf<D, P, Q> = Match<
  Simplify<P & OwnParams<D>>,
  Simplify<Q & OwnQuery<D>>,
  DataOf<D>
>;

/** What a Route's error View is handed: what failed, and how to try again. */
export interface ErrorProps {
  readonly error: unknown;
  readonly retry: () => void;
}

export interface TreeParts {
  readonly Match: unknown;
  readonly layout: unknown;
  readonly error: unknown;
  readonly notFound: unknown;
  readonly pending: unknown;
}

type LayoutOf<Parts extends TreeParts, M> = (Parts & {
  readonly Match: M;
})['layout'];

interface LooseNode<Parts extends TreeParts, D, P, Q> {
  readonly view?: { readonly actor: AnyActor };
  readonly props?: (match: MatchOf<D, P, Q>) => unknown;
  readonly input?: (match: MatchOf<D, P, Q>) => unknown;
  readonly layout?: LayoutOf<Parts, MatchOf<D, P, Q>>;
  readonly error?: Parts['error'];
  readonly pending?: Parts['pending'];
  readonly routes?: LooseTree<
    Parts,
    Kids<D>,
    Simplify<P & OwnParams<D>>,
    Simplify<Q & OwnQuery<D>>
  >;
}

type LooseTree<Parts extends TreeParts, C, P, Q> = {
  readonly [K in keyof C]?: LooseNode<Parts, C[K], P, Q>;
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
type StrictTree<C, P, Q, T> = {
  readonly [K in keyof C]-?: StrictNode<
    C[K],
    P,
    Q,
    K extends keyof T ? NonNullable<T[K]> : {}
  >;
} & { readonly [K in Exclude<keyof T, keyof C>]: never };

export interface LooseRoot<Parts extends TreeParts, C> {
  readonly view?: { readonly actor: AnyActor };
  readonly layout?: LayoutOf<Parts, Match<{}, {}, never>>;
  readonly notFound?: Parts['notFound'];
  readonly error?: Parts['error'];
  readonly pending?: Parts['pending'];
  readonly routes: LooseTree<Parts, C, {}, {}>;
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

export type NeedsIn<T, Above = never> = T extends object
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

/** What every renderer's `Router.mount` gives beside the Router's View. */
export interface MountedRoutes<R> {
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
}
