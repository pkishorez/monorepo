import versions from './versions.json' with { type: 'json' };

export { ConnectServerForConnectUi, PATH } from './contract.ts';
export const VERSION = versions[0]!.version;
