export {
  StdTable,
  type DriftResult,
  type EntityRecord,
  type EntitySurface,
  type ScanOptions,
  type StdTableHandle,
  type StdTableMeta,
  type StoredSnapshotReads,
  type TableStream,
} from './std-table/index.js';
export type {
  AccessPatternDefinition,
  EntityDefinitionOf,
  GlobalSecondaryIndex,
  KeyedEntityDefinition,
  KeyPath,
  KeyPathValue,
  PrimaryIndex,
  SingleEntityDefinition,
  TableDefinition,
  TotalKeyPath,
} from './std-table/index.js';
export type {
  KeyedEntity,
  KeyedEntityDanger,
  KeyedEntityTx,
  PutOptions,
  PutResult,
  QueryOptions,
  QueryPage,
  SingleEntity,
  SingleEntityTx,
} from './std-table/index.js';
export { splitVersionedName, StdTableService } from './std-table/index.js';
export {
  DatabaseError,
  type DatabaseErrorReason,
  type TransactOperation,
  type TransactOutcome,
} from './std-table/index.js';
export {
  SnapshotUnreadable,
  type StoredTableSnapshot,
} from './std-table/index.js';
