export {
  areaOf,
  configFile,
  isChecked,
  matches,
  parseConfig,
  presets,
} from './project/rules/index.ts';
export {
  checkProject,
  isSource,
  openProject,
  sourceExtensions,
} from './project/index.ts';
export {
  indexFiles,
  isIndexFile,
  isInside,
  joinPath,
  listTree,
  parentOf,
  relativeTo,
} from './shared/tree/index.ts';

export type {
  Area,
  Config,
  ConfigResult,
  Door,
  Pass,
  PresetName,
  Rules,
} from './project/rules/index.ts';
export { type ContractsRule } from './project/rules/contracts/index.ts';
export { type ImportsRule } from './project/rules/imports/index.ts';
export type {
  CheckOptions,
  CommentOptions,
  CommentReport,
  Excepted,
  Import,
  OpenProject,
  PackageReport,
  PackageResult,
  Project,
  Unreachable,
  Violation,
  ViolationKind,
  Warning,
} from './project/index.ts';
export type { Tree } from './shared/tree/index.ts';
