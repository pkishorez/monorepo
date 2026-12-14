import { Data } from 'effect';
import type { Effect, Layer, Schema } from 'effect';
import type { AnyRouteDefinition } from '../../routing/route/index.ts';
import type { ParamNames, Routes } from '../../routing/types.ts';

/** What a Static Data Effect fails with when there is nothing at its path: the page answers 404. */
export class NotFound extends Data.TaggedError('NotFound')<{}> {}

type Deeper = [never, 0, 1, 2, 3, 4, 5, 6, 7];

type Levels<
  C,
  Name extends string,
  Path extends string,
  Depth extends number = 8,
> = [Depth] extends [never]
  ? never
  : {
      [K in keyof C & string]: C[K] extends AnyRouteDefinition
        ? | {
              readonly name: `${Name}${K}`;
              readonly pattern: `${Path}${C[K]['path']}`;
              readonly data: C[K]['data'];
            }
          | Levels<
              C[K]['children'],
              `${Name}${K}.`,
              `${Path}${C[K]['path']}`,
              Deeper[Depth]
            >
        : never;
    }[keyof C & string];

type Level = {
  readonly name: string;
  readonly pattern: string;
  readonly data: unknown;
};

/** Every param down to a Route, as its URL writes it. */
export type ParamsAt<L extends Level> = {
  readonly [P in ParamNames<L['pattern']>]: string;
};

type Encoded<D> = D extends Schema.Top ? D['Encoded'] : never;

type HasParams<L extends Level> = [ParamNames<L['pattern']>] extends [never]
  ? false
  : true;

/** What `Start.static` says of one Route: its paths to draw, its Static Data, or that it is never drawn at the build. */
export type StaticRoute<L extends Level, R> = {
  /** `false`: this Route and the ones under it are never drawn at the build. */
  readonly prerender?: false;
} & (HasParams<L> extends true
  ? {
      /** Every path to draw, by its params down to this Route, encoded: needed for a Route with params that is drawn. */
      readonly paths?: () => Effect.Effect<
        ReadonlyArray<ParamsAt<L>>,
        unknown,
        R
      >;
    }
  : { readonly paths?: never }) &
  (L['data'] extends Schema.Top
    ? {
        /** This Route's Static Data at a path, encoded; fails with `Start.notFound()` when there is none. */
        readonly data: (
          params: ParamsAt<L>,
        ) => Effect.Effect<Encoded<L['data']>, unknown, R>;
      }
    : { readonly data?: never });

type AllLevels<C> = Extract<Levels<C, '', ''>, Level>;

type ChildrenIn<R> = R extends { readonly '~children'?: infer C }
  ? NonNullable<C>
  : never;

type NameOf<L> = L extends { readonly name: infer N extends string }
  ? N
  : never;

type WithData<C> = NameOf<Extract<AllLevels<C>, { readonly data: Schema.Top }>>;

type Named<C, N> = Extract<AllLevels<C>, { readonly name: N }>;

/** Each Route by its dotted name, `Blog.Post`; one with Static Data must say how to make it. */
export type StaticRoutes<C, R> = {
  readonly [N in WithData<C>]: StaticRoute<Named<C, N>, R>;
} & {
  readonly [N in Exclude<NameOf<AllLevels<C>>, WithData<C>>]?: StaticRoute<
    Named<C, N>,
    R
  >;
};

/** What `Start.static` takes. */
export interface StaticOptions<Rs> {
  /** What the Effects below Require; built once per build, or once per CDN Worker. */
  readonly layer?: Layer.Layer<any, unknown, never>;
  readonly routes: NoInfer<StaticRoutes<ChildrenIn<Rs>, any>>;
}

export interface AnyStaticRoute {
  readonly prerender?: false;
  readonly paths?: () => Effect.Effect<
    ReadonlyArray<Readonly<Record<string, string>>>,
    unknown
  >;
  readonly data?: (
    params: Readonly<Record<string, string>>,
  ) => Effect.Effect<unknown, unknown>;
}

/** The app's Static Data and the paths drawn at the build: what `src/static.server.ts` default-exports. */
export interface Statics {
  readonly '~static': {
    readonly routes: Routes<any>;
    readonly layer: Layer.Layer<any, unknown, never> | undefined;
    readonly entries: Readonly<Record<string, AnyStaticRoute>>;
  };
}

/**
 * The Static Data of each Route that has some, and the paths of each Route
 * with params to draw at the build: `export default Start.static(routes, { routes: { … } })`.
 *
 * Every Route without params is drawn, and every path listed; never one with
 * `prerender: false` or under one.
 */
export const make = <Rs extends Routes<any>>(
  routes: Rs,
  options: StaticOptions<Rs>,
): Statics => ({
  '~static': {
    routes,
    layer: options.layer,
    entries: options.routes as unknown as Readonly<
      Record<string, AnyStaticRoute>
    >,
  },
});

/** What a Static Data Effect fails with when nothing is at its path: `Effect.fail(Start.notFound())`, and the page answers 404. */
export const notFound = (): NotFound => new NotFound();

export const staticsOf = (exported: unknown): Statics['~static'] | undefined =>
  (exported as Partial<Statics> | null | undefined)?.['~static'];
