export const PluginEnv = {
  name: 'KE_PLUGIN',
  socket: 'KE_SOCKET',
  host: 'KE_HOST_SOCKET',
  data: 'KE_DATA',
  state: 'KE_STATE',
  cache: 'KE_CACHE',
} as const;

export const RPC_PATH = '/rpc';

export const READY = { ready: true } as const;

export const isReady = (message: unknown) =>
  typeof message === 'object' &&
  message !== null &&
  'ready' in message &&
  message.ready === true;

export const MCP_PATH = '/mcp';

export const stepMessage = (step: string) => ({ step }) as const;

export const failedMessage = (why: string) => ({ failed: why }) as const;

const textAt = (message: unknown, field: string): string | null =>
  typeof message === 'object' &&
  message !== null &&
  field in message &&
  typeof (message as Record<string, unknown>)[field] === 'string'
    ? ((message as Record<string, unknown>)[field] as string)
    : null;

export const stepOf = (message: unknown) => textAt(message, 'step');

export const failedOf = (message: unknown) => textAt(message, 'failed');

export interface PluginFolders {
  readonly data: string;
  readonly state: string;
  readonly cache: string;
}
