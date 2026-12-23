import versions from './versions.json' with { type: 'json' };

export {
  appUiPath,
  CloudServerForCloudUi,
  Computer,
  PATH,
  Refused,
  Releases,
} from './contract.ts';
export const VERSION = versions[0]!.version;

export type { App, AppOnComputer, Status, Versions } from './contract.ts';
