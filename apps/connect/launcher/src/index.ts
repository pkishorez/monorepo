export { VERSION as LAUNCHER_VERSION } from '@kestack/connect-contracts/launcher/for-connect-server';
export { runLauncher } from './run-launcher.ts';
export { cloudLayer } from './services/cloud/real/index.ts';
export { connectProcess } from './services/connect-process/fake/index.ts';

export type { Pace } from './actor-launcher/index.ts';
export type { Environment } from './environment.ts';
export type { ConnectProgram } from './services/connect-process/contract/index.ts';
