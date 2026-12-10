export const PluginEnv = {
  listen: 'PLUGIN_LISTEN',
  data: 'PLUGIN_DATA',
  assets: 'PLUGIN_ASSETS',
  connectUrl: 'CONNECT_URL',
  connectToken: 'CONNECT_TOKEN',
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

export const HTTP_PATH = '/http';

export const DESCRIBE_FLAG = '--describe';
