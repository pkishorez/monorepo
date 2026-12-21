import versions from './versions.json' with { type: 'json' };

export { CloudForConnectServer, PATH, Refused } from './contract.ts';
export const VERSION = versions[0]!.version;

export { AppManifest } from '../../../app-manifest/index.ts';
export type { Computer, Status, WantedApp } from './contract.ts';
