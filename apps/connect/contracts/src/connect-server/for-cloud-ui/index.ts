import versions from './versions.json' with { type: 'json' };

export {
  AppsSeen,
  ConnectServerForCloudUi,
  PATH,
  Refused,
} from './contract.ts';
export const VERSION = versions[0]!.version;

export type { AppSeen, AppStatus } from './contract.ts';
