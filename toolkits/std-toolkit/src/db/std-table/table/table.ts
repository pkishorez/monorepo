import type { Stream } from 'effect';
import type {
  AnyEntityESchema,
  AnyUnkeyedESchema,
} from '../../../eschema/index.js';
import type {
  ChangeNotice,
  Entity,
  SingletonEntity,
} from '../../../core/index.js';
import type { DatabaseError } from '../error/index.js';
import type { StoredItem, StdTableService } from '../contract/index.js';
import {
  Table as DefinitionTable,
  type AccessPatternDefinition,
  type GlobalSecondaryIndex,
  type GlobalSecondaryIndexMap,
  type LocalSecondaryIndex,
  type LocalSecondaryIndexMap,
  type PrimaryIndex,
  type SnapshotEntityRecord,
  type SnapshotRecord,
  type SnapshotVersionRecord,
  type TableBuilder as DefinitionTableBuilder,
  type TableDefinition as DefinitionTableDefinition,
  type TableTopologyBuilder as DefinitionTopologyBuilder,
} from '../definition/index.js';
import type {
  AnyTransactOp,
  KeyedBuilderStart,
  KeyedEntity,
  PutOp,
  SingleBuilder,
  SingleEntity,
  TableEffect,
  TransactOp,
} from '../entity/index.js';
import { decorateTable } from './decoration.js';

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

export interface StdTable<
  Name extends string = string,
  Primary extends PrimaryIndex = PrimaryIndex,
  Lsis extends LocalSecondaryIndexMap = LocalSecondaryIndexMap,
  Gsis extends GlobalSecondaryIndexMap = GlobalSecondaryIndexMap,
> {
  readonly logicalName: Name;
  readonly primary: Primary;
  readonly localSecondaryIndexes: Lsis;
  readonly globalSecondaryIndexes: Gsis;
  readonly registeredEntities: DefinitionTableDefinition<Name>['registeredEntities'];
  readonly storedSnapshot: StoredSnapshotReads<Name>;
  entity<S extends AnyEntityESchema>(
    schema: S,
  ): KeyedBuilderStart<Name, S, Lsis, Gsis>;
  singleEntity<S extends AnyUnkeyedESchema>(schema: S): SingleBuilder<Name, S>;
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

export interface TableBuilder<Name extends string> {
  readonly logicalName: Name;
  primary<Pk extends string, Sk extends string>(
    pk: Pk,
    sk: Sk,
  ): TopologyBuilder<Name, PrimaryIndex<Pk, Sk>, {}, {}>;
}

export interface TopologyBuilder<
  Name extends string,
  Primary extends PrimaryIndex,
  Lsis extends LocalSecondaryIndexMap,
  Gsis extends GlobalSecondaryIndexMap,
> {
  lsi<Slot extends string, Sk extends string>(
    name: Slot,
    sk: Sk,
  ): TopologyBuilder<
    Name,
    Primary,
    Lsis & Record<Slot, LocalSecondaryIndex<Slot, Primary['pk'], Sk>>,
    Gsis
  >;
  gsi<Slot extends string, Pk extends string, Sk extends string>(
    name: Slot,
    pk: Pk,
    sk: Sk,
  ): TopologyBuilder<
    Name,
    Primary,
    Lsis,
    Gsis & Record<Slot, GlobalSecondaryIndex<Slot, Pk, Sk>>
  >;
  build(): StdTable<Name, Primary, Lsis, Gsis>;
}

const wrapTopology = <
  Name extends string,
  Primary extends PrimaryIndex,
  Lsis extends LocalSecondaryIndexMap,
  Gsis extends GlobalSecondaryIndexMap,
>(
  builder: DefinitionTopologyBuilder<Name, Primary, Lsis, Gsis>,
): TopologyBuilder<Name, Primary, Lsis, Gsis> => ({
  lsi<Slot extends string, Sk extends string>(name: Slot, sk: Sk) {
    return wrapTopology(builder.lsi(name, sk));
  },
  gsi<Slot extends string, Pk extends string, Sk extends string>(
    name: Slot,
    pk: Pk,
    sk: Sk,
  ) {
    return wrapTopology(builder.gsi(name, pk, sk));
  },
  build() {
    return decorateTable(builder.build()) as StdTable<
      Name,
      Primary,
      Lsis,
      Gsis
    >;
  },
});

export const StdTable = {
  make<const Name extends string>(name: Name): TableBuilder<Name> {
    const builder = DefinitionTable.make(
      name as never,
    ) as DefinitionTableBuilder<Name>;
    return {
      logicalName: name,
      primary(pk, sk) {
        return wrapTopology(builder.primary(pk, sk));
      },
    };
  },
};
