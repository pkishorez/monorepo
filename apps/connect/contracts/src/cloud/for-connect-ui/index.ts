import versions from './versions.json' with { type: 'json' };

export { CloudForConnectUi, PATH, Refused } from './contract.ts';
export const VERSION = versions[0]!.version;

export type { AppManifest } from '../../../app-manifest/index.ts';
export type {
  Catalog,
  Chosen,
  ChosenApp,
  Computer,
  Status,
} from './contract.ts';
