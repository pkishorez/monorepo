import { Schema } from 'effect';

export const PluginEnv = {
  listen: 'PLUGIN_LISTEN',
  data: 'PLUGIN_DATA',
  computer: 'PLUGIN_COMPUTER',
  connectUrl: 'CONNECT_URL',
  connectToken: 'CONNECT_TOKEN',
  credential: 'CONNECT_CREDENTIAL',
  cloud: 'CONNECT_CLOUD',
} as const;

export const TOKEN_HEADER = 'connect-token';

const bytes = new TextEncoder();

export const sameSecret = (given: string, held: string): boolean => {
  const offered = bytes.encode(given);
  const kept = bytes.encode(held);
  let differs = offered.length ^ kept.length;
  for (let at = 0; at < kept.length; at++)
    differs |= (offered[at] ?? 0) ^ kept[at]!;
  return differs === 0;
};

export const RPC_PATH = '/rpc';

export const MCP_PATH = '/mcp';

export const DESCRIBE_FLAG = '--describe';

export const CHECKS_FLAG = '--checks';

export const ChecksFailed = Schema.Array(Schema.String);
