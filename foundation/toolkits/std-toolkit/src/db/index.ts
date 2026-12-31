export { checkTable, loadSteps, setUpTable } from './migrations/index.js';
export {
  SetupRefused,
  splitVersionedName,
  StdTable,
  StdTableService,
} from './std-table/index.js';
export type {
  CheckedVersion,
  Migrations,
  PhysicalTable,
  SetupFailure,
} from './migrations/index.js';
export type { StdTableMeta, TableMode } from './std-table/index.js';
