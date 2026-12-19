import versions from './versions.json' with { type: 'json' };

export { ConnectUiForAppUi, HELLO } from './contract.ts';
export const VERSION = versions[0]!.version;
