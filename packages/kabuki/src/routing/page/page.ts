import { Schema } from 'effect';
import { Actor } from '../../core/actor/index.ts';
import type {
  ActorType,
  AnyActor,
  AnyChild,
  AnyDefined,
  Behavior,
  DataEntry,
  DataOfWritten,
  DataWritten,
  DeclaredOf,
  DeclaredOperations,
  Doubled,
  Defined,
  KidsByState,
  OpenOfBehavior,
  ProvidedOf,
  OperationsAsked,
  OperationWritten,
  Reads,
  Refused,
  Requires,
  StructOf,
  StructWritten,
  Tagged,
  TaggedOf,
  TaggedWritten,
  Types,
  Undeclared,
  Unprovided,
  Unread,
} from '../../core/actor/index.ts';
import { QueryCache } from '../../query/index.ts';
import type { Query, QueryResult } from '../../query/index.ts';
import {
  Navigation,
  NotFoundError,
  RedirectError,
  levelSchema,
  paramsKey,
  pick,
  wholeQuery,
} from '../route/index.ts';
import { notFound, redirect } from './failures.ts';
import type {
  Children,
  Codec,
  Fields,
  LevelOf,
  MetadataOf,
  Node,
  PlaceSchema,
  SaidMode,
  Simplify,
  Value,
} from '../route/index.ts';
import {
  PageFailure as PageFailureSchema,
  loaderData,
  loaderRead,
  queryOf,
} from './loading/index.ts';
import type { Bound, PageFailure } from './loading/index.ts';
import { whereSchema } from './where/index.ts';
import type { Carried, Where } from './where/index.ts';

/*
 * A page: an Actor with a place in the URL, in the same two steps as any.
 *
 * 1. Define  `Page.define({ path, params, query, loader, pages, … })`:
 *            where it is in the URL, what its Loader gives, the pages under
 *            it, and the Actor's own Schemas, its own `data` among them.
 *            Its Props are worked out from them. A page definition is an
 *            Actor definition and a node of the Routes: `Router.define(App)`
 *            reads the tree of them down from the root, and makes each
 *            page's Query, `TaskPage.query`.
 * 2. Build   `Project.build({ pages, … })`: how it behaves, as an
 *            Actor's `build` takes it, and the build of each page under it,
 *            each made a Child: there while the URL names it, made again
 *            when its params change, handed its params, query and `route`.
 *
 * Its Loader's answer is its `data.loader`, which Kabuki reads for it: its
 * Query's result for its args, kept in the Query cache, and set by the
 * server before the page is first drawn.
 */

type Single = { readonly _tag: 'Single' };

/** What `Page.define` takes: where the page is and what it loads, then the Actor's own Schemas. */
export interface PageOptions<
  P extends Fields,
  Q extends Fields,
  D,
  M extends SaidMode | undefined,
  C extends object,
  MW extends StructWritten | undefined,
  SW extends TaggedWritten | undefined,
  GW extends TaggedWritten | undefined,
  R extends Requires,
  QW extends { readonly [name: string]: OperationWritten } = {},
  DW extends { readonly [name: string]: DataWritten } = {},
> {
  /** What the page is about, as `Actor.define`'s `description`: in its Blueprint. */
  readonly description?: string;
  /** Its path under the page above: `/projects/:id`. None, or `/`, adds nothing. */
  readonly path?: string;
  /** The Schema of each path param it names. */
  readonly params?: P;
  /** The Schema of each query field it reads; a change in one loads its data again. */
  readonly query?: Q;
  /**
   * The Schema of what its Loader gives: it needs one, in
   * `loaders.server.ts`. The page reads the answer as `data.loader`.
   */
  readonly loader?: Codec<D>;
  /**
   * The tags its Loader's answer answers to, from its Query's args, for a
   * Mutation's `invalidates` and `QueryCache.reload`; `page:<dotted name>`
   * besides.
   */
  readonly tags?: (args: ArgsOf<P, Q>) => ReadonlyArray<string>;
  /**
   * What it reads from outside besides its Loader, by name, as any Actor's
   * `data`: its Build says how. `loader` is its Loader's, never its own.
   */
  readonly data?: DW;
  /**
   * How it is first drawn, if later than the page above it: `dynamic`, at
   * the request, or `client`, in the browser. Its parent's unless said, and
   * static at the root: a page is never drawn earlier than the page above
   * it, so no page says `static`.
   */
  readonly render?: M;
  /**
   * How long, in milliseconds, its Loader's answer stays fresh in the Query
   * cache once it arrives: its Query's `staleTime`. A Move or a Preload uses
   * a fresh answer and loads nothing; an older one is shown and loaded
   * again behind it. Its parent's unless said, else the Router's. A static
   * page has none: its data is fresh until the next deploy, so one that
   * says it throws when the router is made.
   */
  readonly staleTime?: number;
  /** What it says about itself, from its params, query and its Loader's answer once there. */
  readonly metadata?: MetadataOf<P, Q, D>;
  /** The definitions of the pages under it, each named by its key here. */
  readonly pages?: C;
  /**
   * Whether it keeps the page below: the pages of the history entry under
   * the one shown are made too, beside the pages shown, so its View can draw
   * the page below under the current one, as a stack of screens does. Its
   * Router hands it that entry's Route as `route.below`, and
   * `Page.below(children)` reads its pages there. The root page's alone is
   * read; false unless said.
   */
  readonly below?: boolean;
  /** The Capabilities its own Workers, Commands and Provides use. `Navigation` is always among them. */
  readonly requires?: R;
  /** Always a struct, its Schema or its fields: an Update gives only the fields that change. */
  readonly model?: MW;
  /** Its States, as a tagged union's Schema or its cases by tag. */
  readonly state?: SW;
  /** Its Messages, as a tagged union's Schema or its cases by tag. */
  readonly message?: GW;
  /** The questions code outside the tree may ask it, by name: what each is asked with, and what it answers. */
  readonly operations?: QW;
}

type ModelOf<W> = [W] extends [undefined] ? {} : StructOf<W>;
type StateOf<W> = [W] extends [undefined] ? Single : TaggedOf<W>;
type MessageOf<W> = [W] extends [undefined] ? never : TaggedOf<W>;

/** What a page is handed as Props. */
export type PageProps<P extends Fields, Q extends Fields, C> = {
  /** Its own path params. */
  readonly params: Schema.Struct.Type<P>;
  /** Its own query. */
  readonly query: Schema.Struct.Type<Q>;
  /** Where it sits; `route.page` is the Route one level down, if the URL goes on. */
  readonly route: Where<LevelOf<C>>;
};

/**
 * What a page's Query is asked with: its own path params, those of the
 * pages above it, and its own query unless it is static.
 */
export type ArgsOf<P extends Fields, Q extends Fields> = Simplify<
  Schema.Struct.Type<P> & Partial<Schema.Struct.Type<Q>>
> &
  Readonly<Record<string, unknown>>;

/** A page's Loader as a Query: `TaskPage.query`. */
export type PageQuery<P extends Fields, Q extends Fields, D> = Query<
  ArgsOf<P, Q>,
  D,
  PageFailure
>;

/** The `data.loader` of a page whose Loader gives `D`: its Query's result. */
export type LoaderEntry<D> = DataEntry<
  QueryResult<D, PageFailure, never>,
  QueryResult<D, PageFailure, never>
>;

/** Every data entry of a page: its own, and `loader` if it has a Loader. */
export type PageData<D, Own> = Simplify<
  Own & ([D] extends [never] ? {} : { readonly loader: LoaderEntry<D> })
>;

/** What a page Requires besides its own: Navigation, and the Query cache if it has a Loader. */
export type PageRequires<R extends Requires, D> = 0 extends 1 & D
  ? Requires
  : [D] extends [never]
    ? readonly [...R, typeof Navigation]
    : readonly [...R, typeof Navigation, typeof QueryCache];

/** A page definition: a node of the Routes, and the definition of its Actor. */
export interface PageDefinition<
  P extends Fields = any,
  Q extends Fields = any,
  C extends object = any,
  D = any,
  M extends SaidMode | undefined = any,
  Model = any,
  State extends Tagged = any,
  Msg extends Tagged = any,
  R extends Requires = any,
  Qs extends DeclaredOperations = any,
  Own = any,
>
  extends
    Node<P, Q, C, D, M>,
    Defined<
      'Page',
      void,
      PageProps<P, Q, C>,
      Model,
      State,
      Msg,
      PageRequires<R, D>,
      never,
      Qs,
      PageData<D, Own>
    > {
  /**
   * Its Loader as a Query, for anyone: read, reload or patch it as any
   * Query, and name its tags in a Mutation's `invalidates`. Made when its
   * router is made: read before, it throws.
   */
  readonly query: [D] extends [never] ? never : PageQuery<P, Q, D>;
  /** Whether it keeps the page below, as `Page.define`'s `below`. */
  readonly below: boolean;
  /** Its types, as written: read by the types alone, never there. */
  readonly '~page'?: {
    readonly params: P;
    readonly query: Q;
    readonly children: C;
    readonly data: [D];
    readonly own: Own;
    readonly model: Model;
    readonly state: State;
    readonly message: Msg;
    readonly requires: R;
    readonly operations: Qs;
  };
}

/** What `Page.define` gives: the page's definition, and its own `build`. */
export interface PageBuilder<
  P extends Fields,
  Q extends Fields,
  C extends object,
  D,
  M extends SaidMode | undefined,
  Model,
  State extends Tagged,
  Msg extends Tagged,
  R extends Requires,
  Qs extends DeclaredOperations,
  Own,
> {
  /**
   * How the page behaves, as an Actor's definition takes it, and under
   * `pages` the build of each page this one names. A page with nothing to
   * say about how it behaves is built with nothing. Under `data` it says
   * how it reads its own entries alone: `loader` is Kabuki's.
   */
  build<
    const B extends PageBehaviorOf<
      PageDefinition<P, Q, C, D, M, Model, State, Msg, R, Qs, Own>
    >,
  >(
    behavior: B &
      Undeclared<B, Qs> &
      Unprovided<B> &
      Doubled<B> &
      Unread<B, Own>,
  ): BuiltPage<
    PageDefinition<P, Q, C, D, M, Model, State, Msg, R, Qs, Own> &
      PageBuilder<P, Q, C, D, M, Model, State, Msg, R, Qs, Own>,
    B
  >;
  build(
    ...nothing: {} extends PageBehaviorOf<
      PageDefinition<P, Q, C, D, M, Model, State, Msg, R, Qs, Own>
    >
      ? []
      : [behavior: never]
  ): BuiltPage<
    PageDefinition<P, Q, C, D, M, Model, State, Msg, R, Qs, Own> &
      PageBuilder<P, Q, C, D, M, Model, State, Msg, R, Qs, Own>,
    {}
  >;
}

export type AnyPageDefinition = PageDefinition;

/** A built page: its Actor, the definition it was built from, and the builds of the pages under it. */
export type PageBuild<
  Def = AnyPageDefinition,
  A = AnyActor,
  Pages = any,
> = A & {
  /** The definition it was built from. */
  readonly page: Def;
  /** The build of each page under it, by name. */
  readonly pages: Pages;
};

export type AnyPageBuild = PageBuild<AnyPageDefinition, AnyActor, any>;

/** The build of each page under a definition: one per page it names, built from that page's definition. */
type PagesOf<C> = {
  readonly [K in keyof C]: PageBuild<C[K], AnyActor, any>;
};

/** What a page's `build` takes besides the Actor's behavior: the builds of the pages under it, if it has any. */
type WithPages<C> = [keyof C] extends [never]
  ? { readonly pages?: never }
  : { readonly pages: PagesOf<C> };

/** What the types of a page definition hold, as written. */
interface PageTypes {
  readonly params: Fields;
  readonly query: Fields;
  readonly children: object;
  readonly data: [unknown];
  readonly own: unknown;
  readonly model: unknown;
  readonly state: Tagged;
  readonly message: Tagged;
  readonly requires: Requires;
  readonly operations: DeclaredOperations;
}

type PropsOf<T extends PageTypes> = PageProps<
  T['params'],
  T['query'],
  T['children']
>;

type RequiresOf<T extends PageTypes> = PageRequires<
  T['requires'],
  T['data'][0]
>;

type DataOf<T extends PageTypes> = PageData<T['data'][0], T['own']>;

/**
 * How the page `D` defines may be built: as any Actor, reading every data
 * entry, `loader` too, and saying how it reads its own alone.
 */
export type PageBehaviorOf<D> = D extends {
  readonly '~page'?: infer T extends PageTypes;
}
  ? Omit<
      Behavior<
        void,
        PropsOf<T>,
        T['model'],
        T['state'],
        T['message'],
        RequiresOf<T>,
        never,
        T['operations'],
        DataOf<T>
      >,
      'data'
    > &
      Reads<T['model'], T['state'], PropsOf<T>, RequiresOf<T>, T['own']> &
      WithPages<T['children']>
  : never;

/** Each page under it, as a Child of the page: there while the URL names it. */
type PageKids<Pages> = {
  readonly [K in keyof Pages]: {
    readonly actor: Pages[K];
    readonly while: Function;
    readonly key: Function;
  };
};

/** What the pages under it still need from above, before its own `provides`. */
type PagesOpen<Pages> = {
  [K in keyof Pages]: Types<Pages[K]>['open'];
}[keyof Pages];

type PagesIn<B> = B extends { readonly pages: infer Pages } ? Pages : {};

/** The page `D` defines, built with `B`. */
export type BuiltPage<D, B> = D extends {
  readonly '~page'?: infer T extends PageTypes;
}
  ? PageBuild<
      D,
      ActorType<
        'Page',
        void,
        PropsOf<T>,
        T['model'],
        T['state'],
        T['message'],
        {
          readonly [S in T['state']['_tag']]: KidsByState<T['state'], B>[S] &
            PageKids<PagesIn<B>>;
        },
        | OpenOfBehavior<RequiresOf<T>, B>
        | Exclude<PagesOpen<PagesIn<B>>, ProvidedOf<B>>,
        OperationsAsked<B, T['operations']>,
        never,
        DataOf<T>
      >,
      PagesIn<B>
    >
  : never;

/** The root page is no place: a page with a path, params or a Loader is refused. */
export type Rootless<G> = G extends {
  readonly '~page'?: {
    readonly params: infer P;
    readonly data: [infer D];
  };
}
  ? [D] extends [never]
    ? [keyof P] extends [never]
      ? unknown
      : { readonly 'the root page has no params': never }
    : { readonly 'the root page has no loader': never }
  : unknown;

/** A page's own `data` naming `loader`, refused: it is its Loader's. */
type Reserved<DW> = DW extends { readonly loader: unknown }
  ? {
      readonly data: {
        readonly loader: '`loader` is the page’s Loader’s: its own data may not name it';
      };
    }
  : unknown;

/** Where a router hands a page what it knows once made: its place. */
const BIND = Symbol.for('@kestack/kabuki/routing/bind');

/**
 * A page definition: where it is in the URL, what its Loader gives, the
 * pages under it, and its own Schemas. Its Props are worked out from them.
 */
const define = <
  const P extends Fields = {},
  const Q extends Fields = {},
  D = never,
  M extends SaidMode | undefined = undefined,
  const C extends { readonly [name: string]: AnyPageDefinition } = {},
  const MW extends StructWritten | undefined = undefined,
  const SW extends TaggedWritten | undefined = undefined,
  const GW extends TaggedWritten | undefined = undefined,
  const R extends Requires = readonly [],
  const QW extends { readonly [name: string]: OperationWritten } = {},
  const DW extends { readonly [name: string]: DataWritten } = {},
>(
  options: PageOptions<P, Q, D, M, C, MW, SW, GW, R, QW, DW> &
    Refused<{ readonly model: MW; readonly state: SW }> &
    Reserved<DW>,
): PageDefinition<
  P,
  Q,
  C,
  D,
  M,
  ModelOf<MW>,
  StateOf<SW>,
  MessageOf<GW>,
  R,
  DeclaredOf<{ readonly operations: QW }>,
  DataOfWritten<{ readonly data: DW }>
> &
  PageBuilder<
    P,
    Q,
    C,
    D,
    M,
    ModelOf<MW>,
    StateOf<SW>,
    MessageOf<GW>,
    R,
    DeclaredOf<{ readonly operations: QW }>,
    DataOfWritten<{ readonly data: DW }>
  > => {
  const params = (options.params ?? {}) as Fields;
  const search = (options.query ?? {}) as Fields;
  const pages = (options.pages ?? {}) as Children;
  const loader = options.loader as Codec<unknown> | undefined;
  const own = (options.data ?? {}) as Readonly<Record<string, DataWritten>>;
  const props = Schema.Struct({
    params: Schema.Struct(params),
    query: Schema.Struct(search),
    route: whereSchema(
      Object.keys(pages).length > 0 ? levelSchema(pages, false) : undefined,
    ),
  });
  const data = { ...own, ...(loader ? { loader: loaderData(loader) } : {}) };
  /** The page as an Actor: what its own `build` builds from. */
  const actor = (Actor.define as (name: string, written: object) => Buildable)(
    'Page',
    {
      props,
      ...(options.description ? { description: options.description } : {}),
      requires: [
        ...(options.requires ?? []),
        Navigation,
        ...(loader ? [QueryCache] : []),
      ],
      ...(options.model ? { model: options.model } : {}),
      ...(options.state ? { state: options.state } : {}),
      ...(options.message ? { message: options.message } : {}),
      ...(options.operations ? { operations: options.operations } : {}),
      ...(Object.keys(data).length > 0 ? { data } : {}),
    },
  );
  /** What it knows once its router is made: its dotted name, its Render Mode, its Query. */
  let bound: Bound | undefined;
  const boundOf = (): Bound => {
    if (!bound)
      throw new Error(
        "[@kestack/kabuki/routing] a page's Query is read before its router is made: `Router.define` makes it",
      );
    return bound;
  };
  const bind = (place: PlaceSchema) => {
    if (Object.hasOwn(own, 'loader'))
      throw new Error(
        `[@kestack/kabuki/routing] ${place.name} names \`loader\` in its own \`data\`: \`loader\` is its Loader's`,
      );
    if (!loader) return;
    if (bound && bound.name !== place.name)
      throw new Error(
        `[@kestack/kabuki/routing] one page definition is at ${bound.name} and at ${place.name}: a page is at one place`,
      );
    const same =
      bound?.staleTime === place.staleTime && bound.render === place.render;
    bound = {
      name: place.name,
      render: place.render,
      staleTime: place.staleTime,
      query:
        same && bound
          ? bound.query
          : queryOf(place, loader, options.tags as never),
    };
  };
  const definition = {
    name: 'Page',
    shape: actor.shape,
    path: options.path ?? '/',
    params,
    search,
    input: loader,
    render: options.render,
    staleTime: options.staleTime,
    metadata: options.metadata,
    children: pages,
    below: options.below === true,
    get query() {
      return boundOf().query;
    },
    [BIND]: bind,
    build: (behavior?: object) =>
      build(definition as unknown as AnyPageDefinition, actor, behavior, () =>
        boundOf(),
      ),
  };
  return definition as never;
};

/**
 * Hands every page of a tree its place, as the router made it, by dotted
 * name: each page with a Loader makes its Query. Throws for a page whose
 * own `data` names `loader`.
 */
export const bindPages = (
  children: Children,
  places: ReadonlyArray<PlaceSchema>,
) => {
  const byName = new Map(places.map((place) => [place.name, place]));
  const walk = (layer: Children, above: string) => {
    for (const [tag, node] of Object.entries(layer)) {
      const name = above ? `${above}.${tag}` : tag;
      const bind = (node as unknown as Record<symbol, unknown>)[BIND] as
        | ((place: PlaceSchema) => void)
        | undefined;
      const place = byName.get(name);
      if (bind && place) bind(place);
      walk(node.children as Children, name);
    }
  };
  walk(children, '');
};

type Data = { readonly props: { readonly route: Carried } };

/**
 * Names a page's build after where it is placed, for devtools and errors:
 * a page's Shape does not know its key, so each build is `Page` until the
 * page above it, or the Router for the root, places it. A build already
 * named keeps its name.
 */
export const named = (build: AnyPageBuild, name: string) => {
  if (build.name !== 'Page') return;
  (build as { name: string }).name = name;
  (build.definition as { name: string }).name = name;
};

/** An Actor's definition, loosely, with its own `build`. */
type Buildable = AnyDefined & {
  readonly build: (behavior: object) => AnyActor;
};

/** What a page's Child below is named after: the page's key, then BELOW. */
const BELOW = '~below';

/**
 * Its Child for each page under it: there while the URL names it, made again
 * when its params change. When it keeps the page below, beside each is its
 * Child below: the same page, there while the Route below names it.
 */
const pagesOf = (
  definitions: Children,
  builds: Readonly<Record<string, AnyPageBuild>>,
  keepsBelow: boolean,
) =>
  Object.fromEntries(
    Object.entries(definitions).flatMap(([tag, definition]) => {
      const build = builds[tag];
      if (!build)
        throw new Error(
          `[@kestack/kabuki/routing] the page "${tag}" has no build in \`pages\``,
        );
      if (build.page !== definition)
        throw new Error(
          `[@kestack/kabuki/routing] the build given for the page "${tag}" is built from another page's definition`,
        );
      named(build, tag);
      const nameOf = ({ props }: Data) =>
        props.route.name ? `${props.route.name}.${tag}` : tag;
      const slot = (valueOf: (data: Data) => Value | undefined) => ({
        actor: build,
        while: (data: Data) => valueOf(data)?._tag === tag,
        // A page with a Loader is made again by each Reload anew.
        key: (data: Data) =>
          definition.input && data.props.route.renew
            ? `${paramsKey(definition, valueOf(data)!)}~${data.props.route.renew}`
            : paramsKey(definition, valueOf(data)!),
        props: (data: Data) => {
          const value = valueOf(data)!;
          const { route } = data.props;
          return {
            params: pick(definition.params, value),
            query: pick(definition.search, value),
            route: {
              name: nameOf(data),
              ...(value['page'] === undefined ? {} : { page: value['page'] }),
              params: { ...route.params, ...pick(definition.params, value) },
              notFound: null,
              ...(route.renew ? { renew: route.renew } : {}),
            },
          };
        },
      });
      const shown = [
        tag,
        slot(({ props }) => props.route.page as Value | undefined),
      ] as const;
      return keepsBelow
        ? [
            shown,
            [
              `${tag}${BELOW}`,
              slot(({ props }) => props.route.below as Value | undefined),
            ] as const,
          ]
        : [shown];
    }),
  );

/**
 * The pages of the history entry under the one shown, by key, as
 * `self.children` holds the pages shown: each there while the Route below
 * names it, so a View can draw the page below under the current one. Only
 * the root has them, and only when its Router keeps the page below.
 */
const below = <C extends object>(
  children: C,
): { readonly [K in keyof C]?: C[K] } =>
  Object.fromEntries(
    Object.entries(children)
      .filter(([name, child]) => name.endsWith(BELOW) && child !== undefined)
      .map(([name, child]) => [name.slice(0, -BELOW.length), child]),
  ) as never;

/**
 * A page built: how it behaves, as an Actor's definition takes it, and
 * under `pages` the build of each page its definition names. What a page
 * definition's own `build` runs.
 */
function build(
  definition: AnyPageDefinition,
  page: Buildable,
  behavior: any,
  bound: () => Bound,
): unknown {
  type Made = Readonly<Record<string, AnyChild>>;
  const {
    pages: builds = {},
    data: reads,
    ...written
  } = (behavior ?? {}) as {
    readonly pages?: Readonly<Record<string, AnyPageBuild>>;
    readonly data?: Readonly<Record<string, unknown>>;
    readonly children?: Made;
    readonly states?: Record<string, { readonly children?: Made }>;
  };
  if (typeof written.children === 'function')
    throw new Error(
      "[@kestack/kabuki/routing] a page's `children` is an object of Children, each made with `Actor.child`, not a function",
    );
  if (definition.input && reads && Object.hasOwn(reads, 'loader'))
    throw new Error(
      "[@kestack/kabuki/routing] a page's Build reads `loader` itself: Kabuki reads it, from the page's Loader",
    );
  const pages = definition.children as Children;
  const own = [
    ...Object.keys(written.children ?? {}),
    ...Object.values(written.states ?? {}).flatMap((block) =>
      Object.keys(block?.children ?? {}),
    ),
  ];
  for (const name of own)
    if (name in pages)
      throw new Error(
        `[@kestack/kabuki/routing] a page's Child "${name}" has the name of one of its pages`,
      );
  const data = {
    ...reads,
    ...(definition.input ? { loader: loaderRead(bound) } : {}),
  };
  const actor = page.build({
    ...written,
    ...(Object.keys(data).length > 0 ? { data } : {}),
    children: {
      ...written.children,
      ...pagesOf(pages, builds, definition.below),
    },
  });
  return Object.assign(actor, { page: definition, pages: builds });
}

/**
 * Pages: `define` says what one is, an Actor with a place in the URL, and
 * the pages under it; its own `build` says how it behaves, with the build of
 * each page under it. `below` reads, from a page's Children, the pages of
 * the history entry under the one shown. A Loader fails with `notFound()` and `redirect(route or
 * URL)`, whose Schemas are `NotFound` and `Redirect`; a page reads its
 * Loader's failure as a `PageFailure`, whose Schema is `Failure`.
 * `wholeQuery` is a query field holding the whole query, every pair as
 * written.
 */
export const Page = {
  define,
  below,
  notFound,
  redirect,
  wholeQuery,
  NotFound: NotFoundError,
  Redirect: RedirectError,
  Failure: PageFailureSchema,
};
