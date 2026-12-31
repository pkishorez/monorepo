import { Effect } from 'effect';
import type { Command } from '@kestack/kabuki';
import type { Context, Duration, Layer, Stream } from 'effect';
import { ReplicaPlanError } from '../../contract/index.js';
import type {
  ReplicaStorage,
  ReplicaStorageError,
  Requiring,
  Unsent,
  Writable,
} from '../../contract/index.js';
import {
  codecOf,
  define,
  fingerprintOf,
  gcTimeOf,
  onDisk,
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
  KeyedArgs,
  KeysArgs,
  KeysOf,
  NoGroup,
  Selection,
} from './definition.js';
import type { Info } from './service.js';
import type { Keys, Selector, Source } from './source/index.js';
import { indexesOf, plan } from './table/index.js';
import type {
  PartitionDef,
  RowCodec,
  Strategy,
  Version,
} from './table/index.js';
import {
  answered,
  deleteRow,
  insertRow,
  strip,
  updateRow,
  waited,
} from './writes.js';

export interface RowWrites<Row> {
  readonly insert: (row: Row) => void;
  readonly update: (id: string, change: (draft: Draft<Row>) => void) => void;
  readonly delete: (id: string) => void;
}

export interface RowConfirms<Row> {
  readonly insert: (rows: ReadonlyArray<Row>) => void;
  readonly upsert: (rows: ReadonlyArray<Row>) => void;
  readonly remove: (ids: ReadonlyArray<string>) => void;
  readonly refresh: () => void;
}

export interface CollectionShape<Name extends string, Row, K> {
  readonly name: Name;
  readonly at: {} extends K
    ? (keys?: K) => Source<Decorated<Row, K> & object>
    : (keys: K) => Source<Decorated<Row, K> & object>;
  readonly group: (
    selection?: Selection<K>,
  ) => Source<Decorated<Row, K> & object>;
}

export type CollectionDef<Name extends string, Row, K, R> = Context.Service<
  CollectionShape<Name, Row, K>,
  CollectionShape<Name, Row, K>
> &
  Requiring<
    | Context.Service<
        CollectionShape<Name, Row, K>,
        CollectionShape<Name, Row, K>
      >
    | typeof ReplicaStorage
  > &
  Writable<
    { readonly at: (...keys: KeysArgs<K>) => RowWrites<Row> },
    {
      readonly at: (...keys: KeysArgs<K>) => RowConfirms<Row>;
      readonly group: (selection?: Selection<K>) => GroupConfirms;
    }
  > & {
    readonly layer: Layer.Layer<
      CollectionShape<Name, Row, K>,
      never,
      R | ReplicaStorage
    >;
    readonly upsert: (
      ...args: KeyedArgs<K, [rows: ReadonlyArray<Row>]>
    ) => Command<void, CollectionShape<Name, Row, K>>;
    readonly update: (
      ...args: KeyedArgs<K, [id: string, change: (draft: Row) => Row | void]>
    ) => Command<void, CollectionShape<Name, Row, K>>;
    readonly remove: (
      ...args: KeyedArgs<K, [ids: ReadonlyArray<string>]>
    ) => Command<void, CollectionShape<Name, Row, K>>;
    readonly effect: {
      readonly upsert: (
        ...args: KeyedArgs<K, [rows: ReadonlyArray<Row>]>
      ) => Effect.Effect<
        void,
        ReplicaStorageError,
        CollectionShape<Name, Row, K>
      >;
      readonly update: (
        ...args: KeyedArgs<K, [id: string, change: (draft: Row) => Row | void]>
      ) => Effect.Effect<
        void,
        ReplicaStorageError,
        CollectionShape<Name, Row, K>
      >;
      readonly remove: (
        ...args: KeyedArgs<K, [ids: ReadonlyArray<string>]>
      ) => Effect.Effect<
        void,
        ReplicaStorageError,
        CollectionShape<Name, Row, K>
      >;
    };
  };

export interface CollectionOptions<G extends AnyGroup, Row, R, Gate> {
  readonly group?: G;
  readonly schema: Codec<Row>;
  readonly id: keyof NoInfer<Row> & string;
  readonly version?: (row: NoInfer<Row>) => Version;
  readonly deleted?: (row: NoInfer<Row>) => boolean;
  readonly sync?: (keys: KeysOf<G>) => Strategy<NoInfer<Row>, R>;
  readonly partitions?: ReadonlyArray<PartitionDef<KeysOf<G>, NoInfer<Row>, R>>;
  readonly gate?: (keys: KeysOf<G>) => Stream.Stream<boolean, never, Gate>;
  readonly gcTime?: Duration.Input;
}

const refreshHeld = (info: Info) =>
  Effect.flatMap(info.tables, (tables) =>
    Effect.map(
      Effect.forEach(tables, (table) => table.refresh(table.held())),
      (waits) => waits.flat(),
    ),
  );

const targetOf = (info: Info) => {
  const table = info.service.tableOf(info.keys);
  const { path } = table;
  const began = table.begin();
  const refreshing = refreshHeld(info);
  const refreshed = waited(refreshing);
  return {
    key: info.id,
    writes: {
      insert: (row: object) => insertRow(info, row),
      update: (id: string, change: (draft: any) => void) =>
        updateRow(info, id, change),
      delete: (id: string) => deleteRow(info, id),
    },
    unsent: (add: (change: Unsent) => void) => ({
      insert: (row: object) =>
        add({ op: 'insert', path, id: info.service.spec.rows.id(row), row }),
      update: (id: string, change: (draft: any) => void) =>
        add({ op: 'update', path, id, change }),
      delete: (id: string) => add({ op: 'delete', path, id }),
    }),
    confirms: {
      insert: (rows: ReadonlyArray<object>) => table.insert(rows.map(strip)),
      upsert: (rows: ReadonlyArray<object>) =>
        answered(table.confirm(began, rows.map(strip), []), refreshed),
      remove: (ids: ReadonlyArray<string>) =>
        Effect.asVoid(table.confirm(began, [], ids)),
      refresh: () => Effect.asVoid(refreshing),
    },
    refreshed,
  };
};

const accessOf = (
  name: string,
  partitions: ReadonlyArray<PartitionDef<any, any, any>>,
): Access => ({
  canSync: () => true,
  keys: (info, where) => {
    const planned = plan(partitions, where, info.cachedOnly);
    return planned._tag === 'Planned'
      ? planned.keys
      : new ReplicaPlanError({ message: `${name}: ${planned.message}` });
  },
  refresh: refreshHeld,
  target: targetOf,
});

const split = (args: ReadonlyArray<unknown>, arity: number) =>
  args.length > arity
    ? { keys: args[0] as Keys, rest: args.slice(1) }
    : { keys: {} as Keys, rest: args };

export const makeCollection =
  (needs: Commands) =>
  <
    const Name extends string,
    Row,
    R = never,
    G extends AnyGroup = NoGroup,
    Gate = never,
  >(
    name: Name,
    options: CollectionOptions<G, Row, R, Gate>,
  ): CollectionDef<Name, Row, KeysOf<G>, R | Gate> => {
    type K = KeysOf<G>;
    type Shape = CollectionShape<Name, Row, K>;
    const names = options.group?.names ?? [];
    const codec = codecOf(options.schema);
    const idOf = (row: Row) =>
      String((row as Record<string, unknown>)[options.id]);
    const rows: RowCodec<Row> = {
      id: idOf,
      version: options.version ?? idOf,
      deleted: options.deleted ?? (() => false),
      ...codec,
    };
    const partitions: ReadonlyArray<PartitionDef<any, any, any>> =
      options.partitions ?? [{ fields: null, sync: options.sync ?? null }];
    const indexes = indexesOf(partitions);

    const { tag, layer, service, services } = define<Shape>({
      spec: {
        name,
        kind: 'collection',
        names,
        rows: rows as RowCodec<any>,
        partitions,
        gate: (options.gate ?? null) as never,
        gcTime: gcTimeOf(options.gcTime),
        staleTime: null,
        versions: versionsOf(rows, options.version !== undefined),
        fingerprint: fingerprintOf(options.schema, {
          id: options.id,
          indexes,
          stored: 2,
        }),
        indexes,
        keep: onDisk,
        focus: (table) => [table.reload],
      },
      access: accessOf(name, partitions),
      shape: (service): Shape => ({
        name,
        at: ((keys?: K) =>
          service.at((keys ?? {}) as Keys, null, false)) as never,
        group: (selection) =>
          service.group((selection ?? {}) as Selector, false) as never,
      }),
    });

    const tableFor = (keys: Keys) =>
      Effect.map(service, (found) => found.tableOf(keys));

    const upsert = (...args: ReadonlyArray<unknown>) => {
      const { keys, rest } = split(args, 1);
      return Effect.flatMap(tableFor(keys), (table) =>
        table.write(rest[0] as ReadonlyArray<object>, []),
      );
    };
    const remove = (...args: ReadonlyArray<unknown>) => {
      const { keys, rest } = split(args, 1);
      return Effect.flatMap(tableFor(keys), (table) =>
        table.write([], rest[0] as ReadonlyArray<string>),
      );
    };
    const update = (...args: ReadonlyArray<unknown>) => {
      const { keys, rest } = split(args, 2);
      const id = rest[0] as string;
      const change = rest[1] as (draft: Row) => Row | void;
      return Effect.flatMap(tableFor(keys), (table) =>
        table.update(id, (stored) => {
          const draft = { ...stored } as Row;
          return (change(draft) ?? draft) as object;
        }),
      );
    };

    const command = <A>(
      verb: string,
      run: (...args: ReadonlyArray<unknown>) => A,
    ) => {
      const made = needs.command(
        `${name}.${verb}`,
        (args: ReadonlyArray<unknown>) => run(...args) as never,
      );
      return (...args: ReadonlyArray<unknown>) => made(args);
    };

    return Object.assign(tag, {
      layer,
      services,
      upsert: command('upsert', upsert),
      update: command('update', update),
      remove: command('remove', remove),
      effect: { upsert, update, remove },
    }) as unknown as CollectionDef<Name, Row, K, R | Gate>;
  };
