import versions from './versions.json' with { type: 'json' };

export { CloudForConnectServer, PATH } from './contract.ts';
export const VERSION = versions[0]!.version;
