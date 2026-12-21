import versions from './versions.json' with { type: 'json' };

export { ConnectServerForConnectUi, PATH, Refused } from './contract.ts';
export const VERSION = versions[0]!.version;

export type { AppSeen, AppsSeen, AppStatus } from './contract.ts';
