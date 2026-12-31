import type { Layer } from 'effect';
import {
  assertEntitiesComplete,
  contractLayer,
  type StdTableService,
  type StoredItem,
  type TableDefinition,
} from '../std-table/index.js';
import { makeTableContract } from './table/index.js';

export const makeMemoryContract = (
  table: Parameters<typeof makeTableContract>[0],
) => makeTableContract(table, new Map<string, StoredItem>());

/**
 * Keeps a table in this process, ready to use: there is nothing to set up.
 *
 * Every Effect given this one Layer shares its rows. Call it again for an
 * empty table.
 */
const layer = <Name extends string>(table: {
  readonly meta: Pick<
    TableDefinition<Name>,
    'logicalName' | 'localSecondaryIndexes' | 'globalSecondaryIndexes'
  > & { readonly entities: readonly object[] };
}): Layer.Layer<StdTableService<Name>> => {
  assertEntitiesComplete(table);
  return contractLayer(table.meta.logicalName, makeMemoryContract(table.meta));
};

export const Memory = { layer } as const;
