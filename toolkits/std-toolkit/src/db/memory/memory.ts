import { Effect, type Layer } from 'effect';
import {
  contractLayer,
  type StoredItem,
  type StdTableService,
} from '../std-table/contract/index.js';
import type { TableDefinition } from '../std-table/definition/index.js';
import { assertEntitiesComplete } from '../std-table/table/index.js';
import { makeTableContract } from './table/index.js';

type TableSource<Name extends string> = Pick<
  TableDefinition<Name>,
  'logicalName' | 'localSecondaryIndexes' | 'globalSecondaryIndexes'
>;

export interface MemoryBinding<Name extends string> {
  /** Every layer built from this binding shares one table's items. */
  readonly layer: Layer.Layer<StdTableService<Name>>;
  /** A Memory table has nothing to create: setup only checks the StdTable holds every entity. */
  readonly setup: Effect.Effect<void>;
}

/** Internal: a Memory table over any source with the table's topology. */
export const memoryLayer = <Name extends string>(
  table: TableSource<Name>,
): Layer.Layer<StdTableService<Name>> => {
  const items = new Map<string, StoredItem>();
  return contractLayer(table.logicalName, makeTableContract(table, items));
};

/**
 * Binds a StdTable to one in-process table. The table lives as long as the
 * binding: bind again for an empty one.
 */
const bind = <Name extends string>(table: {
  readonly meta: TableSource<Name> & { readonly entities: readonly object[] };
}): MemoryBinding<Name> => ({
  layer: memoryLayer(table.meta),
  setup: Effect.sync(() => assertEntitiesComplete(table)),
});

export const Memory = { bind } as const;
