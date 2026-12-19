export { CliPlatform } from './cli-platform.ts';
export {
  Background,
  BackgroundFailed,
} from './services/background/contract/index.ts';
export {
  Database,
  DatabaseFailed,
} from './services/database/contract/index.ts';
export {
  DownloadFailed,
  Downloads,
} from './services/downloads/contract/index.ts';
export { Folder, FolderFailed } from './services/folder/contract/index.ts';
export {
  AlreadyRunning,
  SingleInstance,
  SingleInstanceFailed,
} from './services/single-instance/contract/index.ts';

export type { CliPlatformOptions } from './cli-platform.ts';
export type {
  BackgroundShape,
  BackgroundStatus,
  Program,
  TurnedOn,
} from './services/background/contract/index.ts';
export type { DatabaseShape } from './services/database/contract/index.ts';
export type {
  Download,
  DownloadsShape,
  Wanted,
} from './services/downloads/contract/index.ts';
export type {
  FolderShape,
  JsonFile,
  JsonOptions,
} from './services/folder/contract/index.ts';
