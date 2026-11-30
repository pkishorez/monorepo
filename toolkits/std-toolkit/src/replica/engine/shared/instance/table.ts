import type { Effect } from 'effect';
import type { Entity } from '../../../../core/index.js';
import { StdTable } from '../../../../db/index.js';
import type { AnyEntityESchema } from '../../../../eschema/index.js';
import type {
  AnyReplica,
  CollectionsOptions,
} from '../../../shared/define/index.js';
import { CursorRow } from './sync/index.js';

/*
 * A Replica's StdTable, named as the Replica: each Collection is a keyed
 * entity of its own ESchema, and one with `by` is read a Window at a time
 * through a secondary index on that field. Each scope's cursor is a row of
 * its own. Every entity is registered here, before any table opens.
 */

/** A keyed entity, as the Instance reads and writes it. */
export interface Surface {
  readonly query: (
    pattern: string,
    input: object,
    options?: object,
  ) => Effect.Effect<
    { readonly items: ReadonlyArray<Entity<any>>; readonly hasMore: boolean },
    unknown,
    any
  >;
  readonly get: (
    key: object,
  ) => Effect.Effect<Entity<any> | null, unknown, any>;
  readonly putOp: (
    entity: Entity<unknown>,
  ) => Effect.Effect<unknown, unknown, any>;
}

export interface ReplicaTable {
  readonly table: StdTable<string, any, any, any>;
  /** Each Collection's entity, by the Collection's name. */
  readonly entities: Readonly<Record<string, Surface>>;
  readonly cursors: Surface;
  /** The Collection an entity name belongs to. */
  readonly collectionOf: ReadonlyMap<string, string>;
}

/** The secondary index a Collection's Windows are read through: `byWalletId`. */
export const indexOf = (by: string) =>
  `by${by.charAt(0).toUpperCase()}${by.slice(1)}`;

const made = new WeakMap<AnyReplica, ReplicaTable>();

const make = (replica: AnyReplica): ReplicaTable => {
  const collections = replica.options.collections as CollectionsOptions;
  const table = StdTable.make(replica.name)
    .primary('pk', 'sk')
    .gsi('GSI1', 'GSI1PK', 'GSI1SK')
    .build();
  const entities: Record<string, Surface> = {};
  const collectionOf = new Map<string, string>();
  for (const [collection, { schema, by }] of Object.entries(collections)) {
    const taken = collectionOf.get(schema.name);
    if (taken !== undefined || schema.name === CursorRow.name)
      throw new Error(
        `[@kestack/std-toolkit/replica] "${replica.name}.${collection}" reads ${schema.name}, as "${taken ?? 'the cursors'}" does: each Collection needs an ESchema of its own`,
      );
    const start = table.entity(schema as AnyEntityESchema).primary();
    const built = (
      by === undefined
        ? start
        : (start as any).index('GSI1', indexOf(by), { pk: [by] })
    ).build();
    entities[collection] = built as unknown as Surface;
    collectionOf.set(schema.name, collection);
  }
  const cursors = table
    .entity(CursorRow)
    .primary({ pk: ['collection'] })
    .build() as unknown as Surface;
  return { table, entities, cursors, collectionOf };
};

/** A Replica's StdTable, made once. */
export const tableOf = (replica: AnyReplica): ReplicaTable => {
  let found = made.get(replica);
  if (found === undefined) {
    found = make(replica);
    made.set(replica, found);
  }
  return found;
};
