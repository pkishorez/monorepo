import { Query } from '@tanstack/db';
import type {
  ExtractContext,
  GetResult,
  InitialQueryBuilder,
  QueryBuilder,
  SingleResult,
} from '@tanstack/db';
import { Effect, Schema } from 'effect';
import type { Context, Stream } from 'effect';
import type { Command } from '@kestack/kabuki';
import type {
  ReadData,
  ReadFollow,
  ReplicaPlanError,
  ReplicaStorageError,
  Requiring,
} from '../../contract/index.js';
import { openLive } from './live.js';
import { observe, settled } from './observe.js';
import { planOf } from './plan.js';
import type { Reads } from './plan.js';
import { ReplicaResult } from './result.js';
import type { ReplicaSyncError } from './result.js';

type Codec<T> = Schema.Codec<T, unknown, never, never>;

type AnyCodec = Schema.Codec<any, any, never, never>;

export type QueryRequires = Readonly<
  Record<string, Context.Key<any, any> & Requiring<unknown>>
>;

export type QuerySources<Req extends QueryRequires> = {
  readonly [Name in keyof Req]: Context.Service.Shape<Req[Name]>;
};

type IdsOf<Req extends QueryRequires> = {
  [Name in keyof Req]: Req[Name] extends Context.Key<infer Id, any>
    ? Id
    : never;
}[keyof Req];

type ServicesOf<Req extends QueryRequires> = {
  [Name in keyof Req]: Req[Name] extends Requiring<infer Key> ? Key : never;
}[keyof Req];

type Virtual = '$hasPendingWrites' | '$origin' | '$collectionId';

type Bare<R> =
  R extends ReadonlyArray<unknown>
    ? R
    : R extends object
      ? R extends { readonly $sync: unknown }
        ? Omit<R, Virtual>
        : Omit<R, Virtual | '$key'>
      : R;

export type QueryRow<R> = R extends object
  ? { [Field in keyof Bare<R>]: Bare<Bare<R>[Field]> }
  : R;

export type QueryValue<Q> =
  ExtractContext<Q> extends SingleResult
    ? QueryRow<GetResult<ExtractContext<Q>>> | null
    : Array<QueryRow<GetResult<ExtractContext<Q>>>>;

export interface QueryOptions<
  Req extends QueryRequires,
  Args extends AnyCodec,
  Q extends QueryBuilder<any>,
> {
  readonly requires: Req;
  readonly args?: Args;
  readonly query: (
    args: Args['Type'],
    sources: QuerySources<Req>,
  ) => (q: InitialQueryBuilder) => Q;
}

export interface QueryNeeds {
  readonly reads: Reads;
  readonly command: <Args, Out, E, R>(
    name: string,
    run: (args: Args) => Effect.Effect<Out, E, R>,
  ) => (args: Args) => Command<Out | void, R>;
  readonly data: <A, E>(schema: Codec<ReplicaResult<A, E>>) => ReadData<A, E>;
  readonly follow: <Held, Args, A, E, R>(
    args: (held: Held) => Args,
    results: (args: Args) => Stream.Stream<ReplicaResult<A, E>, never, R>,
  ) => ReadFollow<Held, Args, A, E, R>;
}

export interface QueryDef<
  Name extends string,
  Args extends AnyCodec,
  Value,
  Ids,
  Services,
> extends Requiring<Services> {
  readonly name: Name;
  readonly args: Args;
  readonly data: ReadData<Value, ReplicaSyncError>;
  readonly read: <Held>(
    args: (held: Held) => Args['Type'],
  ) => ReadFollow<Held, Args['Type'], Value, ReplicaSyncError, Ids>;
  readonly refresh: (args: Args['Type']) => Command<void, Ids>;
  readonly loadOlder: (args: Args['Type']) => Command<void, Ids>;
  readonly prefetch: (args: Args['Type']) => Command<void, Ids>;
  readonly effect: {
    readonly stream: (
      args: Args['Type'],
    ) => Stream.Stream<ReplicaResult<Value, ReplicaSyncError>, never, Ids>;
    readonly snapshot: (
      args: Args['Type'],
    ) => Effect.Effect<ReplicaResult<Value, ReplicaSyncError>, never, Ids>;
    readonly refresh: (
      args: Args['Type'],
    ) => Effect.Effect<void, ReplicaPlanError | ReplicaStorageError, Ids>;
    readonly loadOlder: (
      args: Args['Type'],
    ) => Effect.Effect<void, ReplicaPlanError | ReplicaStorageError, Ids>;
    readonly prefetch: (args: Args['Type']) => Effect.Effect<void, never, Ids>;
  };
}

export const makeQuery =
  (needs: QueryNeeds) =>
  <
    const Name extends string,
    Req extends QueryRequires,
    Q extends QueryBuilder<any>,
    Args extends AnyCodec = Schema.Struct<{}>,
  >(
    name: Name,
    options: QueryOptions<Req, Args, Q>,
  ): QueryDef<Name, Args, QueryValue<Q>, IdsOf<Req>, ServicesOf<Req>> => {
    type Value = QueryValue<Q>;
    type Ids = IdsOf<Req>;
    type Result = ReplicaResult<Value, ReplicaSyncError>;
    const args = (options.args ?? Schema.Struct({})) as Args;
    const entries = Object.entries(options.requires);
    const errorOf = ReplicaResult.errorFrom<never>(undefined);

    const build = (given: Args['Type']) =>
      Effect.gen(function* () {
        const sources: Record<string, unknown> = {};
        for (const [field, tag] of entries) sources[field] = yield* tag;
        return options.query(given, sources as QuerySources<Req>)(new Query());
      }) as Effect.Effect<Q, never, Ids>;

    const stream = (given: Args['Type']) =>
      observe(
        Effect.flatMap(build(given), (built) => openLive(built, needs.reads)),
        errorOf,
      ) as Stream.Stream<Result, never, Ids>;

    const snapshot = (given: Args['Type']) => settled(stream(given));

    const ask = (given: Args['Type'], request: 'refresh' | 'loadOlder') =>
      Effect.flatMap(build(given), (built) =>
        Effect.flatMap(planOf(built, needs.reads.describe), ({ reads }) =>
          needs.reads[request](reads),
        ),
      );

    const refresh = (given: Args['Type']) => ask(given, 'refresh');
    const loadOlder = (given: Args['Type']) => ask(given, 'loadOlder');
    const prefetch = (given: Args['Type']) => Effect.asVoid(snapshot(given));

    const services = [
      ...new Set(entries.flatMap(([, definition]) => definition.services)),
    ];

    return {
      name,
      services,
      args,
      data: needs.data(
        ReplicaResult.schema(Schema.Unknown as unknown as Codec<Value>),
      ),
      read: <Held>(argsFn: (held: Held) => Args['Type']) =>
        needs.follow(argsFn, stream),
      refresh: needs.command(`${name}.refresh`, refresh),
      loadOlder: needs.command(`${name}.loadOlder`, loadOlder),
      prefetch: needs.command(`${name}.prefetch`, prefetch),
      effect: { stream, snapshot, refresh, loadOlder, prefetch },
    } as unknown as QueryDef<Name, Args, Value, Ids, ServicesOf<Req>>;
  };
