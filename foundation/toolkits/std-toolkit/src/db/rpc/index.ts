import { bind } from './client.js';
import { group } from './group.js';
import { handlers, prepared } from './server.js';

/** A StdTable binding over a group's existing RPC connection. */
export const StdTableRpc = { group, bind, handlers, prepared } as const;
export type { RpcConfig } from './client.js';
