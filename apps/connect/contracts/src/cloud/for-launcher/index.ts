import versions from './versions.json' with { type: 'json' };

export { CloudForLauncher, PATH, Refused } from './contract.ts';
export const VERSION = versions[0]!.version;

export type { ComputerReport, ExpectedVersions } from './contract.ts';
