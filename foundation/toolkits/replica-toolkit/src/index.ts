import { makeReplica } from './replica/index.js';
import { mapTable } from './storage/index.js';

export {
  ReplicaPlanError,
  ReplicaStorage,
  ReplicaStorageError,
} from './contract/index.js';
export {
  Inspection,
  Partition,
  ReplicaMutationError,
  ReplicaResult,
  ReplicaSyncError,
  Sync,
} from './replica/index.js';

/** Everything an app defines: `root`, `collection`, `single`, `query`, `mutation`, `transactions`, plus `value` and `requires`. */
export const Replica = makeReplica({ memoryTable: mapTable });

export type {
  ReplicaStorageShape,
  StorageEngine,
  TableSpec,
} from './contract/index.js';
export type {
  AnyGroup,
  CommitHandles,
  CollectionDef,
  CollectionOptions,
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
  QueryDef,
  QueryOptions,
  QueryRow,
  RowSync,
  SingleDef,
  SingleOptions,
  SnapshotOptions,
  Source,
  Strategy,
  SyncStatus,
  Transactions,
  Tx,
} from './replica/index.js';
