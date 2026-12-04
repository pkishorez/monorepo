import type { Stream } from 'effect';
import type {
  ChangeNotice,
  Entity,
  SingletonEntity,
} from '../../../core/index.js';
import type { DatabaseError } from '../error/index.js';
import type { StoredItem, StdTableService } from '../contract/index.js';
import type { TableSnapshot } from '../../../snapshot/index.js';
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
} from '../definition/index.js';
import type {
  AnyTransactOp,
  KeyedEntity,
  PutOp,
  SingleEntity,
  TableEffect,
  TransactOp,
} from '../entity/index.js';
import { makeStdTable } from './decoration.js';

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
    'name' | 'schema' | 'get'
  >;
  readonly entity: Pick<
    KeyedEntity<
      Name,
      typeof SnapshotEntityRecord,
      readonly [],
      InternalPrimary<'name'>
    >,
    'name' | 'schema' | 'get' | 'query'
  >;
  readonly version: Pick<
    KeyedEntity<
      Name,
      typeof SnapshotVersionRecord,
      readonly [],
      InternalPrimary<'id'>
    >,
    'name' | 'schema' | 'get' | 'query'
  >;
}

type TableStream<A, Name extends string> = Stream.Stream<
  A,
  DatabaseError,
  StdTableService<Name>
>;

/**
 * What every StdTable has besides its entities. Its member names are
 * reserved: no entity can be keyed by one in `StdTable.make`.
 */
export interface StdTableMembers<
  Name extends string = string,
  Primary extends PrimaryIndex = PrimaryIndex,
  Lsis extends LocalSecondaryIndexMap = LocalSecondaryIndexMap,
  Gsis extends GlobalSecondaryIndexMap = GlobalSecondaryIndexMap,
> {
  readonly logicalName: Name;
  readonly primary: Primary;
  readonly localSecondaryIndexes: Lsis;
  readonly globalSecondaryIndexes: Gsis;
  /** Every entity the table holds: its own snapshot entities first, then the app's. */
  readonly entities: readonly EntityDefinitionOf<Name>[];
  /** The table's snapshot, captured from code. Setup enforces it. */
  readonly snapshot: TableSnapshot;
  readonly storedSnapshot: StoredSnapshotReads<Name>;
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
  dangerouslyRemoveAllItems(
    confirmation: 'I KNOW WHAT I AM DOING',
  ): TableEffect<{ readonly itemsDeleted: number }, Name>;
  subscribe(): Stream.Stream<ChangeNotice>;
  scan(options?: ScanOptions): TableStream<StoredItem, Name>;
  drift(item: StoredItem): TableEffect<DriftResult, Name>;
  reindex(currentForm: StoredItem): TableEffect<void, Name>;
}

/** A name no entity can be keyed by: a StdTable member. */
export type ReservedName = keyof StdTableMembers;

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

/**
 * A table and every entity it holds, made with `StdTable.make`: the only
 * thing with operations. Each record key is an entity surface.
 */
export type StdTable<
  Name extends string = string,
  Entities extends EntityRecord<Name> = {},
  Primary extends PrimaryIndex = PrimaryIndex,
  Lsis extends LocalSecondaryIndexMap = LocalSecondaryIndexMap,
  Gsis extends GlobalSecondaryIndexMap = GlobalSecondaryIndexMap,
> = StdTableMembers<Name, Primary, Lsis, Gsis> & {
  readonly [K in keyof Entities]: EntitySurface<Entities[K]>;
};

/** Each key that names a StdTable member, mapped to the error it reads as. */
type NoReservedNames<Entities> = {
  readonly [K in keyof Entities]: K extends ReservedName
    ? `"${K}" is reserved by StdTable: key the entity by another name`
    : Entities[K];
};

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
   * it, keyed by the name each surface takes. It throws when an entity was
   * defined on another table, appears twice, or was defined on this one but
   * is missing from the record.
   */
  make<
    const Name extends string,
    Primary extends PrimaryIndex,
    Lsis extends LocalSecondaryIndexMap,
    Gsis extends GlobalSecondaryIndexMap,
    const Entities extends EntityRecord<Name>,
  >(
    table: TableDefinition<Name, Primary, Lsis, Gsis>,
    entities: Entities & NoReservedNames<Entities>,
  ): StdTable<Name, Entities, Primary, Lsis, Gsis> {
    return makeStdTable(table, entities) as never;
  },
};
