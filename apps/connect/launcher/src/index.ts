export { REVISION as LAUNCHER_REVISION } from '@kestack/connect-contracts/launcher/for-connect-server';
export { runLauncher } from './launcher/index.ts';
export { connectProcess } from './launcher/services/connect-process/fake/index.ts';
export { cloudLayer } from './services/cloud/real/index.ts';

export type { Pace } from './launcher/index.ts';
export type { ConnectProgram } from './launcher/services/connect-process/contract/index.ts';
