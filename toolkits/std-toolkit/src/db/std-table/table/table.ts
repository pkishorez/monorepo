import type { Effect, Stream } from 'effect';
import type {
  ChangeNotice,
  Entity,
  SingletonEntity,
} from '../../../core/index.js';
import type { DatabaseError } from '../shared/entity/index.js';
import type {
  StoredItem,
  StdTableService,
} from '../shared/table-contract/index.js';
import type { TableSnapshot } from '../../../snapshot/index.js';
import type {
  SnapshotUnreadable,
  StoredTableSnapshot,
} from '../shared/table-snapshot/index.js';
import {
  Table as DefinitionTable,
  type AccessPatternDefinition,
  type EntityDefinitionOf,
  type GlobalSecondaryIndexMap,
  type KeyedEntityDefinition,
  type LocalSecondaryIndexMap,
  type PrimaryIndex,
  type SingleEntityDefinition,
  type SnapshotEntityRecord,
  type SnapshotRecord,
  type SnapshotVersionRecord,
  type TableBuilder,
  type TableDefinition,
} from '../shared/definition/index.js';
import type {
  AnyTransactOp,
  KeyedEntity,
  PutOp,
  SingleEntity,
  TableEffect,
  TransactOp,
} from '../shared/entity/index.js';
import {
  dangerouslyRemoveAllItems,
  driftItem,
  makeStdTable,
  readSnapshot,
  readStoredSnapshot,
  reindexItem,
  scanTable,
} from './decoration.js';

export interface ScanOptions {
  readonly parallelism?: number;
}

export interface DriftResult {
  readonly drifted: boolean;
  readonly currentForm: StoredItem;
}

/** An internal keyed entity's one access pattern: a single partition, sorted by its id. */
type InternalPrimary<Id extends string> = Record<
  'primary',
  AccessPatternDefinition<undefined, 'primary', readonly [], readonly [Id]>
>;

/**
 * Read-only surfaces over the three internal entities that hold the table's
 * Stored snapshot (ADR 0020). Only setup writes them, so they have no write
 * method, and every read is strongly consistent. `snapshot.get()` reads like
 * any single entity's: before setup first writes it, it returns the code's
 * topology under `persistent`, with `meta._u` empty.
 */
export interface StoredSnapshotReads<Name extends string> {
  readonly snapshot: Pick<
    SingleEntity<Name, typeof SnapshotRecord>,
    'meta' | 'get'
  >;
  readonly entity: Pick<
    KeyedEntity<
      Name,
      typeof SnapshotEntityRecord,
      readonly [],
      InternalPrimary<'name'>
    >,
    'meta' | 'get' | 'query'
  >;
  readonly version: Pick<
    KeyedEntity<
      Name,
      typeof SnapshotVersionRecord,
      readonly [],
      InternalPrimary<'id'>
    >,
    'meta' | 'get' | 'query'
  >;
}

export type TableStream<A, Name extends string> = Stream.Stream<
  A,
  DatabaseError,
  StdTableService<Name>
>;

/**
 * Schema, topology, and snapshot metadata for a made StdTable.
 */
export interface StdTableMeta<
  Name extends string = string,
  Primary extends PrimaryIndex = PrimaryIndex,
  Lsis extends LocalSecondaryIndexMap = LocalSecondaryIndexMap,
  Gsis extends GlobalSecondaryIndexMap = GlobalSecondaryIndexMap,
> {
  readonly logicalName: Name;
  readonly primary: Primary;
  readonly localSecondaryIndexes: Lsis;
  readonly globalSecondaryIndexes: Gsis;
  /** Every entity definition the table holds: its own snapshot entities first, then the app's. */
  readonly entities: readonly EntityDefinitionOf<Name>[];
  /** The table's snapshot, captured from code. Setup enforces it. */
  readonly snapshot: TableSnapshot;
  /** Read-only surfaces over the three internal snapshot entities. */
  readonly storedSnapshot: StoredSnapshotReads<Name>;
}

/** The entities a StdTable is made of, by the name its surface takes. */
export type EntityRecord<Name extends string = string> = Readonly<
  Record<string, EntityDefinitionOf<Name>>
>;

/** The operations of one built entity, as `StdTable.make` gives them. */
export type EntitySurface<D> =
  D extends KeyedEntityDefinition<
    infer N,
    infer S,
    infer Pk,
    readonly string[],
    infer Patterns
  >
    ? KeyedEntity<N, S, Pk, Patterns>
    : D extends SingleEntityDefinition<infer N, infer S>
      ? SingleEntity<N, S>
      : never;

/** Minimal table handle accepted by `StdTable.*` module functions. */
export interface StdTableHandle<Name extends string = string> {
  readonly meta: StdTableMeta<Name>;
}

/**
 * A table and every entity it holds, made with `StdTable.make`: the only
 * thing with operations. Entities live under `entities`, topology and
 * snapshot metadata under `meta`.
 */
export interface StdTable<
  Name extends string = string,
  Entities extends EntityRecord<Name> = {},
  Primary extends PrimaryIndex = PrimaryIndex,
  Lsis extends LocalSecondaryIndexMap = LocalSecondaryIndexMap,
  Gsis extends GlobalSecondaryIndexMap = GlobalSecondaryIndexMap,
> {
  readonly entities: {
    readonly [K in keyof Entities]: EntitySurface<Entities[K]>;
  };
  readonly meta: StdTableMeta<Name, Primary, Lsis, Gsis>;
  transact<const Ops extends readonly AnyTransactOp<Name>[]>(
    ops: Ops,
  ): TableEffect<
    {
      readonly [K in keyof Ops]: Ops[K] extends {
        readonly operationKind: 'checkOp';
      }
        ? null
        : Ops[K] extends PutOp<Name, infer T>
          ? Entity<T> | null
          : Ops[K] extends TransactOp<Name, infer T>
            ? Entity<T> | SingletonEntity<T>
            : never;
    },
    Name
  >;
  subscribe(): Stream.Stream<ChangeNotice>;
}

export const StdTable = {
  /**
   * Starts a table definition: its topology, then `build()`. Entities are
   * defined on the built definition, with `entity` and `singleEntity`.
   */
  define<const Name extends string>(name: Name): TableBuilder<Name> {
    return DefinitionTable.define(name as never) as TableBuilder<Name>;
  },
  /**
   * Makes the StdTable from a table definition and every entity defined on
   * it, keyed by the name each surface takes under `entities`. It throws when
   * an entity was defined on another table, appears twice, or was defined on
   * this one but is missing from the record.
   */
  make<
    const Name extends string,
    Primary extends PrimaryIndex,
    Lsis extends LocalSecondaryIndexMap,
    Gsis extends GlobalSecondaryIndexMap,
    const Entities extends EntityRecord<Name>,
  >(
    table: TableDefinition<Name, Primary, Lsis, Gsis>,
    entities: Entities,
  ): StdTable<Name, Entities, Primary, Lsis, Gsis> {
    return makeStdTable(table, entities) as never;
  },
  /**
   * Portable, table-wide walk of every app item (excluding internal snapshot
   * entities).
   */
  scan<Name extends string>(
    table: { readonly meta: { readonly logicalName: Name } },
    options?: ScanOptions,
  ): TableStream<StoredItem, Name> {
    return scanTable(table, options);
  },
  /**
   * Checks whether a stored item's secondary-index keys differ from what the
   * current entity definition derives for its decoded value.
   */
  drift<Name extends string>(
    table: {
      readonly meta: Pick<StdTableMeta<Name>, 'logicalName' | 'entities'>;
    },
    item: StoredItem,
  ): TableEffect<DriftResult, Name> {
    return driftItem(table, item);
  },
  /**
   * Guarded, silent rewrite of a drifted item to `currentForm`, preserving its
   * `_u` and firing no Change Notice.
   */
  reindex<Name extends string>(
    table: { readonly meta: { readonly logicalName: Name } },
    currentForm: StoredItem,
  ): TableEffect<void, Name> {
    return reindexItem(table, currentForm);
  },
  /**
   * Hard-deletes every non-internal item in the table. Keeps the table's
   * stored snapshot entities.
   */
  dangerouslyRemoveAllItems<Name extends string>(
    table: { readonly meta: { readonly logicalName: Name } },
    confirmation: 'I KNOW WHAT I AM DOING',
  ): TableEffect<{ readonly itemsDeleted: number }, Name> {
    return dangerouslyRemoveAllItems(table, confirmation);
  },
  /** The table's snapshot, captured from code. */
  snapshot(table: StdTableHandle): TableSnapshot {
    return readSnapshot(table);
  },
  /**
   * Reads the table's Stored snapshot strongly consistently and joins its
   * three internal entities, returning `null` before any setup. Writes nothing.
   */
  storedSnapshot<Name extends string>(table: {
    readonly meta: { readonly logicalName: Name };
  }): Effect.Effect<
    StoredTableSnapshot | null,
    DatabaseError | SnapshotUnreadable,
    StdTableService<Name>
  > {
    return readStoredSnapshot(table);
  },
} as const;
