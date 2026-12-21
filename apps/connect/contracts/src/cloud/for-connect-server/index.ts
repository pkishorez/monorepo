import versions from './versions.json' with { type: 'json' };

export {
  AppId,
  AppManifest,
  AppVersion,
  CloudForConnectServer,
  PATH,
  Refused,
} from './contract.ts';
export const VERSION = versions[0]!.version;

export type { Computer, Status, WantedApp } from './contract.ts';
