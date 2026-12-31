import { makeReplica } from './replica/index.js';
import { mapTable } from './storage/index.js';

export {
  ReplicaOffline,
  ReplicaPlanError,
  ReplicaStorage,
  ReplicaStorageError,
} from './contract/index.js';
export {
  Inspection,
  Partition,
  ReplicaMutationError,
  ReplicaResult,
  RetryAfter,
  Sync,
} from './replica/index.js';

/** Everything an app defines: `root`, `collection`, `single`, `query`, `preference`, `mutation`, `outbox`, `transactions`, plus `value` and `requires`. */
export const Replica = makeReplica({ memoryTable: mapTable });

export type {
  ReadData,
  ReplicaStorageShape,
  ReplicaSyncError,
  StorageEngine,
  TableSpec,
} from './contract/index.js';
export type {
  AnyGroup,
  CommitHandles,
  CollectionDef,
  CollectionOptions,
  CollectionShape,
  Group,
  Inspect,
  KeysOf,
  MutationDef,
  MutationOptions,
  NewToOldOptions,
  OldToNewOptions,
  OptimisticHandles,
  PartitionDef,
  Phase,
  PreferenceDef,
  PreferenceOptions,
  QueryDef,
  QueryOptions,
  QueryRow,
  QueuedMutationDef,
  QueuedMutationOptions,
  QueuedTx,
  RowSync,
  RunGiven,
  SingleDef,
  SingleOptions,
  SingleShape,
  SnapshotOptions,
  Source,
  Strategy,
  SyncStatus,
  Transactions,
  Tx,
} from './replica/index.js';
