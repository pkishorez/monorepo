import versions from './versions.json' with { type: 'json' };

export {
  AppId,
  AppManifest,
  AppVersion,
  CloudServerForConnectServer,
  PATH,
  Refused,
  WantedApp,
} from './contract.ts';
export const VERSION = versions[0]!.version;

export type { AppFile, CheckIn, CheckInAnswer, Status } from './contract.ts';
