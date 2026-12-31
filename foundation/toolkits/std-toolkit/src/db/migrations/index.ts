export { Migrations } from './migrations.js';
export { MigrationFailed, newRows, runStep, writeRows } from './run/index.js';
export { checkTable, loadSteps, setUpTable } from './setup.js';
export { openVersion, versionContract } from './shared/versions/index.js';
export type {
  PhysicalTable,
  StorageTable,
  TableLayout,
  TableStorage,
  WipeGuard,
} from './prepare/index.js';
export type { CheckedVersion, SetupFailure, SetupOptions } from './setup.js';
export type {
  AnyStep,
  NewRows,
  Step,
  Surfaces,
  VersionTable,
} from './shared/steps/index.js';
