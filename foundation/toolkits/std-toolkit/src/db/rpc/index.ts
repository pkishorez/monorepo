import { layer, setup } from './client.js';
import { group } from './group.js';
import { handlers, prepared } from './server.js';

/** A StdTable over a group's existing RPC connection. */
export const StdTableRpc = { group, setup, layer, handlers, prepared } as const;
export { MigrationFailed } from '../migrations/index.js';
export { SetupRefused } from '../std-table/index.js';
export type { SetupRefusedReason, TableMode } from '../std-table/index.js';
export type { RpcConfig, RpcSetupConfig } from './client.js';
