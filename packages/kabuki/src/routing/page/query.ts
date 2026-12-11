import { Effect, Option, Schema } from 'effect';
import type { Scope } from 'effect';
import { canonical } from '../../core/index.ts';
import { Query, QueryCache, QueryResult } from '../../query/index.ts';

type AnyQuery = Query<any, any, any, any>;
import { Loading, askOne } from './loading.ts';
import type { Answer } from './loading.ts';
import { Moving } from './moving.ts';
import type { Codec, PlaceSchema, RenderMode } from './route/index.ts';

/** What a page's Loader failing tells the page: why, and whether the place is not found. */
export interface PageFailure {
  readonly reason: string;
  readonly notFound: boolean;
}

export interface Redirected {
  readonly route?: unknown;
  readonly href?: string;
  readonly permanent?: boolean;
}

/**
 * The Schema of a `PageFailure`.
 *
 * It may carry a Redirect besides, which the Router follows and the page never
 * sees.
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

export const redirectIn = (error: unknown): Redirected | undefined =>
  (error as { readonly redirect?: Redirected } | null)?.redirect;

export const redirectOf = (
  result: QueryResult<unknown, PageFailure, never>,
): Redirected | undefined =>
  result._tag === 'Failure' && !result.fetching
    ? redirectIn(result.error)
    : undefined;

export interface Bound {
  readonly name: string;
  readonly render: RenderMode;
  readonly staleTime: number;
  readonly query: AnyQuery;
}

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
    run: (args) =>
      Effect.flatMap(Effect.serviceOption(Loading), (found) =>
        Option.isNone(found)
          ? Effect.never
          : Effect.flatMap(
              askOne(found.value, { name, params: args }),
              (answer) => resultOf(name, loader, answer),
            ),
      ).pipe(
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

const encodedOf = (query: AnyQuery, args: unknown): unknown =>
  Schema.encodeUnknownSync(query.args)(args);

export const dataKeyOf = (query: AnyQuery, args: unknown) =>
  canonical(encodedOf(query, args), 'the args of data "loader"');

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
      const delay = Option.isSome(moving) ? moving.value.delay : 0;
      return yield* cache.follow(
        query,
        args,
        (result) =>
          result._tag === 'Failure' && redirectIn(result.error)
            ? Effect.void
            : set(result as QueryResult<unknown, PageFailure, never>),
        { dedupe: delay },
      ) as Effect.Effect<never>;
    }),
});

export const loaderData = (loader: Codec<unknown>) => ({
  schema: QueryResult.schema(loader, PageFailure, { defects: false }),
  initial: { _tag: 'Pending' } as const,
});
