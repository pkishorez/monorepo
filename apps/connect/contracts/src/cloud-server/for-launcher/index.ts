import versions from './versions.json' with { type: 'json' };

export { CloudServerForLauncher, PATH, Refused } from './contract.ts';
export const VERSION = versions[0]!.version;

export type { CheckIn, CheckInAnswer } from './contract.ts';
