import versions from './versions.json' with { type: 'json' };

export { CloudForConnectUi, PATH } from './contract.ts';
export const VERSION = versions[0]!.version;
