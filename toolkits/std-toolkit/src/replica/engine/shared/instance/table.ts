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
 * its own. The StdTable is made here, before any table opens.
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
  readonly tx: {
    readonly put: (
      entity: Entity<unknown>,
    ) => Effect.Effect<unknown, unknown, any>;
  };
}

export interface ReplicaTable {
  readonly table: StdTable;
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
  const definition = StdTable.define(replica.name)
    .primary('pk', 'sk')
    .gsi('GSI1', 'GSI1PK', 'GSI1SK')
    .build();
  // Keyed as `collection:<name>`, which no StdTable member name looks like.
  const record: Record<string, unknown> = {};
  const collectionOf = new Map<string, string>();
  for (const [collection, { schema, by }] of Object.entries(collections)) {
    const taken = collectionOf.get(schema.name);
    if (taken !== undefined || schema.name === CursorRow.name)
      throw new Error(
        `[@kestack/std-toolkit/replica] "${replica.name}.${collection}" reads ${schema.name}, as "${taken ?? 'the cursors'}" does: each Collection needs an ESchema of its own`,
      );
    const start = definition.entity(schema as AnyEntityESchema).primary();
    record[`collection:${collection}`] = (
      by === undefined
        ? start
        : (start as any).index('GSI1', indexOf(by), { pk: [by] })
    ).build();
    collectionOf.set(schema.name, collection);
  }
  record['cursors'] = definition
    .entity(CursorRow)
    .primary({ pk: ['collection'] })
    .build();
  const table = StdTable.make(
    definition,
    record as never,
  ) as unknown as StdTable & {
    readonly entities: Readonly<Record<string, Surface>>;
  };
  const entities: Record<string, Surface> = {};
  for (const collection of Object.keys(collections))
    entities[collection] = table.entities[
      `collection:${collection}`
    ] as Surface;
  const cursors = table.entities['cursors'] as Surface;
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
