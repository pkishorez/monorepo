import { StdTable } from '../../../db/index.js';

export const SYNC_STORE_TABLE = 'sync-store';

/** The definition the Sync Store's entities are defined on. */
export const syncStoreTable = StdTable.define(SYNC_STORE_TABLE)
  .primary('pk', 'sk')
  .lsi('LSI1', 'LSI1SK')
  .build();

export type OpaqueValue = {} | null;
