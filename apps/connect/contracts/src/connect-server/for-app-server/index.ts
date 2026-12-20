import versions from './versions.json' with { type: 'json' };

export { ConnectServerForAppServer, PATH, Refused } from './contract.ts';
export const VERSION = versions[0]!.version;

export type { Setup } from './contract.ts';
