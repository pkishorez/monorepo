import type { Schema } from 'effect';
import type { Metadata } from './metadata.ts';

/** Each path param's Schema: decoded from the URL's text. */
export type ParamSchema = Schema.Codec<any, string>;

type Fields = Schema.Struct.Fields;

type Simplify<T> = { [K in keyof T]: T[K] } & {};

type SegmentsOf<P extends string> = P extends `${infer A}/${infer B}`
  ? A | SegmentsOf<B>
  : P;

type NameIn<S> = S extends `:${infer N}`
  ? N
  : S extends `*${infer N}`
    ? N
    : never;

/** The names of a path's params: `:name` segments and a final `*name`. */
export type ParamNames<P extends string> = NameIn<SegmentsOf<P>>;

type TypeOf<F> = {
  readonly [K in keyof F]: F[K] extends Schema.Top ? F[K]['Type'] : never;
};

type ParamsType<Path extends string, P> = Simplify<{
  readonly [K in ParamNames<Path>]: K extends keyof P
    ? P[K] extends Schema.Top
      ? P[K]['Type']
      : string
    : string;
}>;

type DataType<D> = [D] extends [never]
  ? never
  : D extends Schema.Top
    ? D['Type']
    : never;

/** What a Route's Metadata function is handed: its own params and query, decoded, and its Static Data once it has arrived. */
export interface MetadataAt<Params, Query, Data> {
  readonly params: Params;
  readonly query: Query;
  readonly data: Data | undefined;
}

/** `'whole'`: the Route keeps its URL's whole query, as written, in `search`. */
export type SearchOption = 'whole' | undefined;

/** The options of `Route.at`. */
export interface RouteOptions<
  Path extends string,
  P,
  Q extends Fields,
  D,
  Ch,
  S extends SearchOption = undefined,
> {
  /** One per `:name` in the path, `Schema.String` when not given; a name the path lacks is a type error. */
  readonly params?: P & {
    readonly [K in Exclude<keyof P, ParamNames<Path>>]: never;
  };
  /** The query this Route reads, as fields whose encoded side is `string` or absent; one named like a param is a type error. */
  readonly query?: Q & {
    readonly [K in Extract<keyof Q, ParamNames<Path>>]: never;
  };
  /**
   * `'whole'` keeps the URL's whole query as `search`, and the URL as written.
   *
   * Every key is kept, named or not, repeated or not: for a query someone else
   * writes, such as a signed one. The `query` fields are read from it as well.
   */
  readonly search?: S;
  /** The Schema of this Route's Static Data, whose encoded side is JSON. */
  readonly data?: D;
  /** Its title and tags, merged over the Routes above it. */
  readonly metadata?:
    | Metadata
    | ((
        at: MetadataAt<
          ParamsType<Path, P>,
          Simplify<Schema.Struct.Type<Q>>,
          DataType<D>
        >,
      ) => Metadata);
  /** Routes under this one: keys are PascalCase; their paths are relative to this one. */
  readonly children?: Ch;
}

/** Any Route definition, whatever it holds. */
export interface AnyRouteDefinition {
  readonly path: string;
  readonly params: Readonly<Record<string, ParamSchema>>;
  readonly query: Fields;
  readonly search: SearchOption;
  readonly data: Schema.Top | undefined;
  readonly metadata: Metadata | ((at: any) => Metadata) | undefined;
  readonly children: Readonly<Record<string, AnyRouteDefinition>>;
}

/** What `Route.at` writes: one Route's path, the Schemas of its params, query and Static Data, its Metadata and the Routes under it. */
export interface RouteDefinition<
  Path extends string = string,
  P = {},
  Q extends Fields = {},
  D = never,
  Ch extends Readonly<Record<string, AnyRouteDefinition>> = {},
  S extends SearchOption = undefined,
> extends AnyRouteDefinition {
  readonly path: Path;
  readonly params: {
    readonly [K in ParamNames<Path>]: K extends keyof P
      ? P[K] extends ParamSchema
        ? P[K]
        : never
      : typeof Schema.String;
  };
  readonly query: Q;
  readonly search: S;
  readonly data: [D] extends [never] ? undefined : D & Schema.Top;
  readonly children: Ch;
}

export type Children = Readonly<Record<string, AnyRouteDefinition>>;

type OwnParams<D> = D extends AnyRouteDefinition
  ? Simplify<TypeOf<D['params']>>
  : never;

type QueryOf<D> = D extends AnyRouteDefinition
  ? Simplify<Schema.Struct.Type<D['query']>>
  : never;

type SearchOf<D> = D extends { readonly search: 'whole' }
  ? {
      /** The URL's whole query, without `?`, as written. */
      readonly search: string;
    }
  : {};

type ChildrenOf<D> = D extends AnyRouteDefinition ? D['children'] : {};

type NamesOf<D> = D extends AnyRouteDefinition
  ? (keyof D['params'] | keyof D['query']) & string
  : never;

type Twice<C, Above> = {
  [K in keyof C]:
    | (NamesOf<C[K]> & Above)
    | Twice<ChildrenOf<C[K]>, Above | NamesOf<C[K]>>;
}[keyof C];

/** The Routes, or a type error naming each param or query field written twice on one way from the root. */
export type Unique<C> = [Twice<C, never>] extends [never]
  ? C
  : C & {
      readonly 'these names are written twice on one way from the root': Twice<
        C,
        never
      >;
    };

/** The decoded Static Data of a Route definition; `never` when it has none. */
export type DataOf<D> = D extends AnyRouteDefinition
  ? D['data'] extends Schema.Top
    ? D['data']['Type']
    : never
  : never;

/** One Route level, tagged by its key; `child` is the Route under it, or null. */
export type RouteOf<C> = {
  [K in keyof C & string]: {
    readonly _tag: K;
    readonly params: OwnParams<C[K]>;
    readonly query: QueryOf<C[K]>;
    readonly child: RouteOf<ChildrenOf<C[K]>> | null;
  } & SearchOf<C[K]>;
}[keyof C & string];

/** A Route as JSON: every param and query field as the URL writes it. */
export interface RouteEncoded {
  readonly _tag: string;
  readonly params: Readonly<Record<string, string>>;
  readonly query: Readonly<Record<string, string>>;
  /** The whole query, at a Route with `search: 'whole'`. */
  readonly search?: string;
  readonly child: RouteEncoded | null;
}

/** One Route definition, as `Router.define` lists it. */
export interface RouteInfo {
  /** Its keys from the root, dotted: `Blog.Post`. */
  readonly name: string;
  /** Its own key: `Post`. */
  readonly key: string;
  /** The name of the Route above it, or null at the root. */
  readonly parent: string | null;
  /** Its whole path, from the root: `/blog/:slug`. */
  readonly pattern: string;
  /** Every param down to it, in the order its URL writes them. */
  readonly params: ReadonlyArray<string>;
  /** Whether it has Static Data. */
  readonly hasData: boolean;
  /** The Schema of its Static Data, if it has any. */
  readonly data: Schema.Top | undefined;
  /** Its Metadata, as written. */
  readonly metadata: AnyRouteDefinition['metadata'];
  /** Its definition, as `Route.at` wrote it: the Schemas of its own params, query and Static Data. */
  readonly definition: AnyRouteDefinition;
}

type Call<Args, R> = {} extends Args ? (args?: Args) => R : (args: Args) => R;

type ArgsOf<D> = OwnParams<D> & QueryOf<D> & Partial<SearchOf<D>>;

type Maker<Root, D, Above> = Call<
  Simplify<Above & ArgsOf<D>>,
  RouteOf<Root>
> & {
  /** What `Router.define` knows of this Route. */
  readonly info: RouteInfo;
} & MakersAt<Root, ChildrenOf<D>, Above & ArgsOf<D>>;

type MakersAt<Root, C, Above> = {
  readonly [K in keyof C & string]: Maker<Root, C[K], Above>;
};

/** `routes.Projects.Task({ id: 4, task: 'a' })`: every param down to it and every query field on the way, in one object. */
export type Makers<C> = MakersAt<C, C, {}>;

/** What `routes.read(url)` says a URL is. */
export type Read<C> =
  | {
      readonly _tag: 'Found';
      readonly route: RouteOf<C>;
      /** Its canonical URL, base included, as `routes.path` writes it. */
      readonly path: string;
    }
  | {
      /** From `redirect`, or a URL written another way than its canonical one. */
      readonly _tag: 'Redirect';
      readonly to: RouteOf<C>;
    }
  | {
      readonly _tag: 'NotFound';
      /** The path that names no Route, without the base or the query. */
      readonly path: string;
    };

/** One Route level with Static Data: its name and the file to load. */
export interface DataFile {
  readonly name: string;
  readonly url: string;
}

/** The URL tree `Router.define` gives, beside its makers. */
export interface RoutesApi<C> {
  /** The Route definitions, for the types alone: never there. */
  readonly '~children'?: C;
  /** The Schema of a Route: a tagged union, nested by `child`. */
  readonly schema: Schema.Codec<RouteOf<C>, RouteEncoded>;
  /** The base path, normalised: `''` or `/app`. */
  readonly base: string;
  /** A URL, with or without the base, read as a Route; its origin and hash are ignored. */
  read(url: string): Read<C>;
  /** A Route written as its URL: base, path and query, and the hash if given. */
  path(route: RouteOf<C>, options?: { readonly hash?: string }): string;
  /** Every Route definition, flat, root first. */
  readonly list: ReadonlyArray<RouteInfo>;
  /** Each level of a Route with Static Data, root first. */
  dataOf(route: RouteOf<C>): ReadonlyArray<DataFile>;
  /** The root's Metadata alone, as `Router.define` was given it: what the App Shell shows before the app draws. */
  readonly rootMetadata: Metadata;
  /** The Metadata of a Route, merged root to leaf; null is the not-found page. */
  metadata(route: RouteOf<C> | null, data: (url: string) => unknown): Metadata;
}

/** What `Router.define` gives: the makers of every Route and the URL tree. */
export type Routes<C> = Makers<C> & RoutesApi<C>;

/** The options of `Router.define`. */
export interface RouterOptions<C, R> {
  /** The path the app is served under, such as `/app`; `/` by default. */
  readonly base?: string;
  /** The root's Metadata, under every Route's. */
  readonly metadata?: Metadata;
  /** The not-found page's Metadata, over the root's. */
  readonly notFound?: Metadata;
  /** Paths that are never a place, by pattern, each to the Route it becomes, followed as a replace. */
  readonly redirect?: {
    readonly [K in keyof R & string]: (
      routes: Makers<C>,
      params: { readonly [N in ParamNames<K>]: string },
    ) => RouteOf<C>;
  };
}
