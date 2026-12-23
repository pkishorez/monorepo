import versions from './versions.json' with { type: 'json' };

export {
  AppId,
  AppManifest,
  AppVersion,
  CloudServerForConnectServer,
  PATH,
  Refused,
} from './contract.ts';
export const VERSION = versions[0]!.version;

export type { AppFile, Computer, Status, WantedApp } from './contract.ts';
