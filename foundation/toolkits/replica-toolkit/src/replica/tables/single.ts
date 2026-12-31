import { Effect, Schema } from 'effect';
import type { Command } from '@kestack/kabuki';
import type { Context, Duration, Layer, Scope, Stream } from 'effect';
import type {
  Observed,
  ReadData,
  ReadFollow,
  ReplicaResult,
  ReplicaStorage,
  ReplicaStorageError,
  ReplicaSyncError,
  Requiring,
  StoredTable,
  Unsent,
  Writable,
} from '../../contract/index.js';
import {
  codecOf,
  define,
  fingerprintOf,
  gcTimeOf,
  inMemory,
  keyOfArgs,
  millisOf,
  onDisk,
  splitKeys,
  versionsOf,
} from './definition.js';
import type {
  Access,
  AnyGroup,
  Codec,
  Commands,
  Decorated,
  Draft,
  GroupConfirms,
  KeysArgs,
  KeysOf,
  NoGroup,
  Selection,
} from './definition.js';
import { leaseOf, sourceInfo } from './reads.js';
import type { Info } from './service.js';
import type { Selector, Source } from './source/index.js';
import { ID_FIELD, Where, fetchOne } from './table/index.js';
import type { PartKey, RowCodec, Strategy, Version } from './table/index.js';
import {
  answered,
  deleteRow,
  insertRow,
  strip,
  updateRow,
  waited,
} from './writes.js';

type SingleRow<A> = A & { readonly $key: string };

export interface ValueWrites<A> {
  readonly insert: (value: A) => void;
  readonly update: (change: (draft: Draft<A>) => void) => void;
  readonly delete: () => void;
}

export interface ValueConfirms<A> {
  readonly upsert: (value: A) => void;
  readonly remove: () => void;
  readonly refresh: () => void;
}

export interface SingleNeeds extends Commands {
  readonly results: <A, E>(
    schema: Codec<A>,
    error: Codec<E> | undefined,
  ) => {
    readonly data: ReadData<A, E | ReplicaSyncError>;
    readonly error: (cause: unknown) => E | ReplicaSyncError;
  };
  readonly follow: <Held, Args, A, E, R>(
    args: (held: Held) => Args,
    results: (args: Args) => Stream.Stream<ReplicaResult<A, E>, never, R>,
  ) => ReadFollow<Held, Args, A, E, R>;
  readonly observe: <A, E, R>(
    open: Effect.Effect<Observed<A>, unknown, R>,
    error: (cause: unknown) => E,
  ) => Stream.Stream<ReplicaResult<A, E>, never, Exclude<R, Scope.Scope>>;
  readonly settled: <A, E, R>(
    results: Stream.Stream<ReplicaResult<A, E>, never, R>,
  ) => Effect.Effect<ReplicaResult<A, E>, never, R>;
  readonly memoryTable: () => StoredTable;
}

export interface SingleShape<Name extends string, A, K, Args> {
  readonly name: Name;
  readonly at: (keys: K & Args) => Source<Decorated<SingleRow<A>, K> & object>;
  readonly group: (
    selection?: Selection<K>,
  ) => Source<Decorated<SingleRow<A>, K> & object>;
}

export type SingleDef<Name extends string, A, E, K, Args, R> = Context.Service<
  SingleShape<Name, A, K, Args>,
  SingleShape<Name, A, K, Args>
> &
  Requiring<
    | Context.Service<
        SingleShape<Name, A, K, Args>,
        SingleShape<Name, A, K, Args>
      >
    | typeof ReplicaStorage
  > &
  Writable<
    { readonly at: (...keys: KeysArgs<K & Args>) => ValueWrites<A> },
    {
      readonly at: (...keys: KeysArgs<K & Args>) => ValueConfirms<A>;
      readonly group: (selection?: Selection<K>) => GroupConfirms;
    }
  > & {
    readonly layer: Layer.Layer<
      SingleShape<Name, A, K, Args>,
      never,
      R | ReplicaStorage
    >;
    readonly args: Schema.Codec<K & Args, any, never, never>;
    readonly data: ReadData<A, E | ReplicaSyncError>;
    readonly read: <Held>(
      args: (held: Held) => K & Args,
    ) => ReadFollow<
      Held,
      K & Args,
      A,
      E | ReplicaSyncError,
      SingleShape<Name, A, K, Args>
    >;
    readonly refresh: (
      args: K & Args,
    ) => Command<void, SingleShape<Name, A, K, Args>>;
    readonly prefetch: (
      args: K & Args,
    ) => Command<void, SingleShape<Name, A, K, Args>>;
    readonly effect: {
      readonly stream: (
        args: K & Args,
      ) => Stream.Stream<
        ReplicaResult<A, E | ReplicaSyncError>,
        never,
        SingleShape<Name, A, K, Args>
      >;
      readonly snapshot: (
        args: K & Args,
      ) => Effect.Effect<
        ReplicaResult<A, E | ReplicaSyncError>,
        never,
        SingleShape<Name, A, K, Args>
      >;
      readonly refresh: (
        args: K & Args,
      ) => Effect.Effect<
        void,
        ReplicaStorageError,
        SingleShape<Name, A, K, Args>
      >;
      readonly latest: (
        args: K & Args,
      ) => Effect.Effect<
        ReplicaResult<A, E | ReplicaSyncError>,
        ReplicaStorageError,
        SingleShape<Name, A, K, Args>
      >;
      readonly prefetch: (
        args: K & Args,
      ) => Effect.Effect<void, never, SingleShape<Name, A, K, Args>>;
    };
  };

export interface SingleOptions<G extends AnyGroup, Args, A, E, R, Gate> {
  readonly group?: G;
  readonly args?: Schema.Codec<Args, any, never, never>;
  readonly schema: Codec<A>;
  readonly error?: Codec<E>;
  readonly fetch?: (
    args: KeysOf<G> & Args,
  ) => Effect.Effect<NoInfer<A>, unknown, R>;
  readonly sync?: (args: KeysOf<G> & Args) => Strategy<NoInfer<A>, R>;
  readonly version?: (value: NoInfer<A>) => Version;
  readonly deleted?: (value: NoInfer<A>) => boolean;
  readonly gate?: (keys: KeysOf<G>) => Stream.Stream<boolean, never, Gate>;
  readonly staleTime?: Duration.Input;
  readonly gcTime?: Duration.Input;
  readonly refetchOnFocus?: boolean;
  readonly persist?: boolean;
  readonly pollEvery?: Duration.Input;
}

const ALL: PartKey = { index: -1, values: [] };

const partOf = (key: string): PartKey => ({ index: 0, values: [key] });

const unique = (keys: ReadonlyArray<PartKey>) => [
  ...new Map(
    keys.map((key) => [JSON.stringify([key.index, key.values]), key]),
  ).values(),
];

const keyed = <A, R>(
  strategy: Strategy<A, R>,
  key: string,
  inner: RowCodec<A>,
): Strategy<SingleRow<A>, R> => ({
  kind: strategy.kind,
  run: (runner) =>
    strategy.run({
      rows: inner,
      saved: runner.saved,
      held: () =>
        new Map(
          Array.from(runner.held(), ([id, row]) => [id, withoutKey(row) as A]),
        ),
      phase: runner.phase,
      recovered: runner.recovered,
      older: runner.older,
      emit: (pulled) => {
        const last = pulled.put.at(-1);
        return runner.emit({
          ...pulled,
          put:
            last === undefined
              ? []
              : [{ ...(last as object), $key: key } as SingleRow<A>],
          remove:
            last === undefined &&
            (pulled.remove.length > 0 || (pulled.missing ?? []).length > 0)
              ? [key]
              : [],
          missing: [],
        });
      },
    }),
});

const withoutKey = (row: object) =>
  Object.fromEntries(Object.entries(row).filter(([field]) => field !== '$key'));

const valueOf = (row: object | undefined) =>
  row === undefined
    ? null
    : Object.fromEntries(
        Object.entries(row).filter(([field]) => !field.startsWith('$')),
      );

const refreshOf = (info: Info) =>
  Effect.flatMap(info.tables, (tables) =>
    Effect.map(
      Effect.forEach(tables, (table) =>
        info.single !== null
          ? table.refresh([partOf(info.single)])
          : Effect.flatMap(table.ids, (ids) =>
              table.refresh(unique([...table.held(), ...ids.map(partOf)])),
            ),
      ),
      (waits) => waits.flat(),
    ),
  );

const targetOf = (info: Info) => {
  const key = info.single as string;
  const table = info.service.tableOf(info.keys);
  const { path } = table;
  const began = table.begin();
  const refreshing = refreshOf(info);
  const refreshed = waited(refreshing);
  return {
    key: info.id,
    writes: {
      insert: (value: object) => insertRow(info, { ...value, $key: key }),
      update: (change: (draft: any) => void) => updateRow(info, key, change),
      delete: () => deleteRow(info, key),
    },
    unsent: (add: (change: Unsent) => void) => ({
      insert: (value: object) =>
        add({ op: 'insert', path, id: key, row: { ...value, $key: key } }),
      update: (change: (draft: any) => void) =>
        add({ op: 'update', path, id: key, change }),
      delete: () => add({ op: 'delete', path, id: key }),
    }),
    confirms: {
      upsert: (value: object) =>
        answered(
          table.confirm(began, [{ ...strip(value), $key: key }], []),
          refreshed,
        ),
      remove: () => Effect.asVoid(table.confirm(began, [], [key])),
      refresh: () => Effect.asVoid(refreshing),
    },
    refreshed,
  };
};

const access: Access = {
  canSync: (info) => info.single !== null,
  keys: (info) => (info.single === null ? [ALL] : [partOf(info.single)]),
  refresh: refreshOf,
  target: targetOf,
};

export const makeSingle =
  (needs: SingleNeeds) =>
  <
    const Name extends string,
    A extends object,
    E = never,
    R = never,
    Args = {},
    G extends AnyGroup = NoGroup,
    Gate = never,
  >(
    name: Name,
    options: SingleOptions<G, Args, A, E, R, Gate>,
  ): SingleDef<Name, A, E, KeysOf<G>, Args, R | Gate> => {
    type K = KeysOf<G>;
    type Shape = SingleShape<Name, A, K, Args>;
    const names = options.group?.names ?? [];
    const argsSchema = (options.args ?? Schema.Struct({})) as Codec<Args>;
    const args = codecOf(argsSchema);
    const value = codecOf(options.schema);
    const version = options.version ?? (() => 0);
    const deleted = options.deleted ?? (() => false);

    const resolve = (given: unknown) => {
      const { keys, rest } = splitKeys(names, given);
      return { keys, key: keyOfArgs(args.encode(rest as Args)) };
    };

    const argsOf = (given: Record<string, unknown>) => {
      const key = String(given[ID_FIELD]);
      const keys = Object.fromEntries(
        names.map((field) => [field, given[field]]),
      );
      return {
        key,
        full: { ...keys, ...(args.decode(JSON.parse(key)) as object) } as K &
          Args,
      };
    };

    const adapt = (
      given: Record<string, unknown>,
    ): Strategy<SingleRow<A>, R> => {
      const { key, full } = argsOf(given);
      const inner: RowCodec<A> = { id: () => key, version, deleted, ...value };
      if (options.sync !== undefined)
        return keyed(options.sync(full), key, inner);
      return keyed(
        fetchOne(options.fetch!(full), options.pollEvery),
        key,
        inner,
      );
    };

    const rows: RowCodec<SingleRow<A>> = {
      id: (row) => row.$key,
      version: (row) => version(row),
      deleted: (row) => deleted(row),
      encode: (row) => ({
        $key: row.$key,
        value: value.encode(withoutKey(row) as A),
      }),
      decode: (stored) => {
        const found = stored as {
          readonly $key: string;
          readonly value: unknown;
        };
        return {
          ...(value.decode(found.value) as object),
          $key: found.$key,
        } as SingleRow<A>;
      },
    };

    const syncs = options.fetch !== undefined || options.sync !== undefined;
    const refetch = options.refetchOnFocus ?? false;

    const { tag, layer, services } = define<Shape>({
      spec: {
        name,
        kind: 'single',
        names,
        rows: rows as RowCodec<any>,
        partitions: [{ fields: [ID_FIELD], sync: syncs ? adapt : null }],
        gate: (options.gate ?? null) as never,
        gcTime: gcTimeOf(options.gcTime),
        staleTime:
          options.staleTime === undefined
            ? null
            : millisOf(options.staleTime, 0),
        versions: versionsOf(rows, options.version !== undefined),
        fingerprint: fingerprintOf(options.schema, { single: true, stored: 2 }),
        indexes: [],
        keep: options.persist === false ? inMemory(needs.memoryTable) : onDisk,
        focus: refetch
          ? (table) => [table.reload, table.refreshStale]
          : (table) => [table.reload],
      },
      access,
      shape: (service): Shape => ({
        name,
        at: (given) => {
          const { keys, key } = resolve(given);
          return service.at(keys, key, false) as never;
        },
        group: (selection) =>
          service.group((selection ?? {}) as Selector, false) as never,
      }),
    });

    const fullArgs = Schema.Struct({
      ...Object.fromEntries(names.map((field) => [field, Schema.String])),
      ...(argsSchema as unknown as { readonly fields?: Schema.Struct.Fields })
        .fields,
    }) as unknown as Schema.Codec<K & Args, any, never, never>;

    const results = needs.results(options.schema, options.error);

    const open = (given: K & Args) =>
      Effect.gen(function* () {
        const info = sourceInfo((yield* tag).at(given));
        const leased = yield* leaseOf([{ info, where: Where.all }]);
        const view = info.view.collection;
        const now = () => valueOf(view.get(info.single as string)) as A | null;
        return {
          value: now,
          empty: () => now() === null,
          status: leased.status,
          listen: (tell: () => void) => {
            const stop = leased.listen(tell);
            const subscription = view.subscribeChanges(tell);
            return () => {
              stop();
              subscription.unsubscribe();
            };
          },
        } satisfies Observed<A | null>;
      });

    const stream = (given: K & Args) =>
      needs.observe(open(given), results.error) as Stream.Stream<
        ReplicaResult<A, E | ReplicaSyncError>,
        never,
        Shape
      >;

    const snapshot = (given: K & Args) => needs.settled(stream(given));

    const refresh = (given: K & Args) =>
      Effect.flatMap(tag, (shape) =>
        Effect.asVoid(refreshOf(sourceInfo(shape.at(given)))),
      );

    const latest = (given: K & Args) =>
      Effect.flatMap(tag, (shape) =>
        waited(refreshOf(sourceInfo(shape.at(given)))),
      ).pipe(Effect.andThen(snapshot(given)));

    const prefetch = (given: K & Args) => Effect.asVoid(snapshot(given));

    return Object.assign(tag, {
      layer,
      services,
      args: fullArgs,
      data: results.data,
      read: <Held>(argsFn: (held: Held) => K & Args) =>
        needs.follow(argsFn, stream),
      refresh: needs.command(`${name}.refresh`, refresh),
      prefetch: needs.command(`${name}.prefetch`, prefetch),
      effect: { stream, snapshot, refresh, latest, prefetch },
    }) as unknown as SingleDef<Name, A, E, K, Args, R | Gate>;
  };
