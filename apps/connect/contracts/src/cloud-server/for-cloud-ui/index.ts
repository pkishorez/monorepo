import versions from './versions.json' with { type: 'json' };

export {
  Catalog,
  Choice,
  Chosen,
  CloudServerForCloudUi,
  PATH,
  Refused,
} from './contract.ts';
export const VERSION = versions[0]!.version;

export type { AppManifest, ChosenApp, Computer, Status } from './contract.ts';
