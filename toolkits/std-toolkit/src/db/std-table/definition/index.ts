export { Table } from './definition.js';
export { definedEntities, internalEntities } from './table-definition.js';
export { keyPathKind } from './key-path-shape.js';
export {
  SnapshotEntities,
  SnapshotEntityRecord,
  SnapshotRecord,
  SnapshotVersionRecord,
} from './snapshot-entities.js';

export type {
  AccessPatternDefinition,
  AccessPatternMap,
  GlobalSecondaryIndex,
  GlobalSecondaryIndexMap,
  IndexComponent,
  KeyPath,
  KeyPathValue,
  KeyRecord,
  EntityDefinitionOf,
  KeyedEntityBuilder,
  KeyedEntityBuilderStart,
  KeyedEntityDefinition,
  LocalSecondaryIndex,
  LocalSecondaryIndexMap,
  PatternFor,
  PrimaryComponent,
  PrimaryIndex,
  SingleEntityBuilder,
  SingleEntityDefinition,
  TableBuilder,
  TableDefinition,
  TableTopologyBuilder,
  TotalKeyPath,
} from './definition.js';
export type {
  SnapshotEntityValue,
  SnapshotValue,
  SnapshotVersionValue,
} from './snapshot-entities.js';
