import { Clock, Effect, Option, Schema } from 'effect';
import type { Scope } from 'effect';
import { canonical } from '../../core/snapshot/index.ts';
import { Query, QueryCache, QueryResult } from '../../query/index.ts';

type AnyQuery = Query<any, any, any, any>;
import { Loading, Moving, askOne } from '../capabilities/index.ts';
import type { Answer } from '../capabilities/index.ts';
import type { Codec, PlaceSchema, RenderMode } from '../route/index.ts';

/*
 * A page's Loader, as a Query: `TaskPage.query`, the one the page's own
 * `data.loader` reads.
 *
 * 1. Make   once the router is made, when the page knows its dotted name,
 *           its Render Mode and its Stale time: args, every path param down
 *           to it and its own query unless it is static; success, its
 *           `loader`; error, `PageFailure`; its tags, the page's and
 *           `page:<dotted name>`.
 * 2. Run    by asking the server's Loader through `Loading`, as a move
 *           always did, batched with every page asked for in the same
 *           moment. Not found and a broken Loader are a `PageFailure`; a
 *           Redirect is one too, carrying where it goes, for the Router.
 * 3. Read   as the page's `data.loader`: what the Query cache holds for
 *           the page's args, never a Redirect, which the Router follows,
 *           and the first answer after a loading screen held until the
 *           Router's `minimum` has passed, so it never flashes. An answer
 *           that landed within the Router's `delay`, as the one the move
 *           that brought the page waited for, is not asked again as the
 *           read starts, stale or not.
 */

/** What a page's Loader failing tells the page: why, and whether the place is not found. */
export interface PageFailure {
  readonly reason: string;
  readonly notFound: boolean;
}

/** Where a Redirect goes: a Route of the app, or a URL outside it. */
export interface Redirected {
  readonly route?: unknown;
  readonly href?: string;
  readonly permanent?: boolean;
}

/**
 * The Schema of a `PageFailure`. It may carry a Redirect besides, which the
 * Router follows and the page never sees.
 */
export const PageFailure = Schema.Struct({
  reason: Schema.String,
  notFound: Schema.Boolean,
  redirect: Schema.optionalKey(
    Schema.Struct({
      route: Schema.optionalKey(Schema.Unknown),
      href: Schema.optionalKey(Schema.String),
      permanent: Schema.optionalKey(Schema.Boolean),
    }),
  ),
}) as unknown as Codec<PageFailure>;

/** The Redirect a page's Query failed with, if it was one. */
export const redirectIn = (error: unknown): Redirected | undefined =>
  (error as { readonly redirect?: Redirected } | null)?.redirect;

/** The Redirect a page's Query's result says, if it failed with one and is not trying again. */
export const redirectOf = (
  result: QueryResult<unknown, PageFailure, never>,
): Redirected | undefined =>
  result._tag === 'Failure' && !result.fetching
    ? redirectIn(result.error)
    : undefined;

/** What a page with a Loader knows once the router is made. */
export interface Bound {
  /** Its dotted name: `Blog.Post`. */
  readonly name: string;
  readonly render: RenderMode;
  /** How long its answer stays fresh: `Infinity` for a static page. */
  readonly staleTime: number;
  /** Its Query: `TaskPage.query`. */
  readonly query: AnyQuery;
}

/** What a page's Query answers with, from what its Loader came to. */
const resultOf = (
  name: string,
  loader: Codec<unknown>,
  answer: Answer,
): Effect.Effect<unknown, PageFailure> => {
  switch (answer._tag) {
    case 'Loaded':
      return Schema.is(Schema.toType(loader))(answer.data)
        ? Effect.succeed(answer.data)
        : Effect.fail({
            reason: `the data of ${name} does not match its Schema`,
            notFound: false,
          });
    case 'NotFound':
      return Effect.fail({ reason: 'Not found', notFound: true });
    case 'Broken':
      return Effect.fail({ reason: answer.reason, notFound: false });
    case 'Redirect':
      return Effect.fail({
        reason: 'Redirected',
        notFound: false,
        redirect: {
          ...(answer.href === undefined
            ? { route: answer.route }
            : { href: answer.href }),
          ...(answer.permanent ? { permanent: true } : {}),
        },
      } as PageFailure);
  }
};

// 1. Make
/** A page's Query, for the place it is at. */
export const queryOf = (
  place: PlaceSchema,
  loader: Codec<unknown>,
  tags: ((args: never) => ReadonlyArray<string>) | undefined,
): AnyQuery => {
  const { name } = place;
  return Query.make(name, {
    args: place.params,
    success: loader,
    error: PageFailure,
    // 2. Run
    run: (args) =>
      Effect.flatMap(Effect.serviceOption(Loading), (found) =>
        Option.isNone(found)
          ? Effect.never
          : Effect.flatMap(
              askOne(found.value, { name, params: args }),
              (answer) => resultOf(name, loader, answer),
            ),
      ).pipe(
        // A page never sees a QueryDefect: one is a broken Loader.
        Effect.catchDefect((defect) =>
          Effect.fail({
            reason: defect instanceof Error ? defect.message : String(defect),
            notFound: false,
          }),
        ),
      ),
    staleTime: place.staleTime,
    tags: (args) => [...(tags?.(args as never) ?? []), `page:${name}`],
  });
};

/** What a page's Query is asked with: every path param down to it, and its own query unless it is static. */
export const argsOf = (
  bound: Bound,
  props: {
    readonly query: Readonly<Record<string, unknown>>;
    readonly route: { readonly params: Readonly<Record<string, unknown>> };
  },
): Readonly<Record<string, unknown>> =>
  bound.render === 'static'
    ? { ...props.route.params }
    : { ...props.route.params, ...props.query };

/**
 * A page's Query args as their Schema encodes them: what its `data.loader`
 * read is keyed by, so a param a Schema decodes to no JSON, as a Date, still
 * gives a key.
 */
const encodedOf = (query: AnyQuery, args: unknown): unknown =>
  Schema.encodeUnknownSync(query.args)(args);

/** The key core gives a page's `data.loader` read for its decoded `args`: what a server sets it for. */
export const keyOf = (query: AnyQuery, args: unknown) =>
  canonical(encodedOf(query, args), 'the args of data "loader"');

// 3. Read
/**
 * How a page reads its `data.loader`: what the Query cache holds for its
 * args. They are handed on encoded, so core keys the read by JSON, and
 * decoded again for the cache.
 */
export const loaderRead = (bound: () => Bound) => ({
  args: ({ props }: { readonly props: Parameters<typeof argsOf>[1] }) =>
    encodedOf(bound().query, argsOf(bound(), props)),
  read: ({
    args: encoded,
    set,
  }: {
    readonly args: unknown;
    readonly set: (
      value: QueryResult<unknown, PageFailure, never>,
    ) => Effect.Effect<void>;
  }): Effect.Effect<never, never, QueryCache | Scope.Scope> =>
    Effect.gen(function* () {
      const { query } = bound();
      const args = Schema.decodeUnknownSync(query.args)(encoded);
      const cache = yield* QueryCache;
      const moving = yield* Effect.serviceOption(Moving);
      const { delay, minimum } = Option.isSome(moving)
        ? moving.value
        : { delay: 0, minimum: 0 };
      // Nothing kept for its args: the page draws a loading screen.
      const before = yield* cache.result(query, args);
      let until =
        before._tag === 'Pending'
          ? (yield* Clock.currentTimeMillis) + minimum
          : 0;
      return yield* cache.follow(
        query,
        args,
        (result) =>
          Effect.gen(function* () {
            // The Router follows a Redirect: the page never sees one.
            if (result._tag === 'Failure' && redirectIn(result.error)) return;
            if (until > 0) {
              const left = until - (yield* Clock.currentTimeMillis);
              until = 0;
              if (left > 0) yield* Effect.sleep(left);
            }
            yield* set(result as QueryResult<unknown, PageFailure, never>);
          }),
        { dedupe: delay },
      ) as Effect.Effect<never>;
    }),
});

/** The `data` entry a page with a Loader declares: its Query's results, `Pending` until one is set. */
export const loaderData = (loader: Codec<unknown>) => ({
  schema: QueryResult.schema(loader, PageFailure, { defects: false }),
  initial: { _tag: 'Pending' } as const,
});
