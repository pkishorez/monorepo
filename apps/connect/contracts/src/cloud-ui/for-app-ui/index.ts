import versions from './versions.json' with { type: 'json' };

export { CloudUiForAppUi, HANDSHAKE, Refused } from './contract.ts';
export const VERSION = versions[0]!.version;

export type { AppServer, Pattern } from './contract.ts';
