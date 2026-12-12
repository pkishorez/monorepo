export {
  parseTableSnapshot,
  referencesIn,
  serializeTableSnapshot,
  validateTableSnapshot,
} from './decoder.js';
export {
  SnapshotDecodeError,
  SnapshotIdentityConflict,
  SnapshotIncompatible,
  TableSnapshotESchema,
  compareStrings,
} from './document.js';
export type {
  ESchemaDefinition,
  ESchemaVersion,
  SnapshotChange,
  TableAccessPatternSnapshot,
  TableEntitySnapshot,
  TableIndexSnapshot,
  TableSnapshot,
} from './document.js';
