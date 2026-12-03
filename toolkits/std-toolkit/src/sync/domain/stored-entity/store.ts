import { StdTable } from '../../../db/index.js';
import { storedReplica } from './replica.js';
import { storedReplicaCursor } from './replica-cursor.js';
import { storedSyncState } from './sync-state.js';
import { syncStoreTable } from './table.js';

/** The StdTable a Sync Store keeps its data in. */
export const syncStore = StdTable.make(syncStoreTable, {
  replicas: storedReplica,
  replicaCursors: storedReplicaCursor,
  syncStates: storedSyncState,
});
