import type { PluginStatus } from '@kestack/connect/plugin';
import type { WebTools } from '@kestack/connect-plugin-bot/api';
import type { InstanceOf } from '@kestack/kabuki/types';
import { type BotShape, type Instance, keyOf } from './shape.ts';

type Data = InstanceOf<typeof BotShape>;

export type Block = 'Offline' | 'Away' | 'NotRunning';

export type Tone = 'ready' | 'busy' | 'failed' | 'idle';

export const droppedKeys = (
  saved: ReadonlyArray<string>,
  live: ReadonlyArray<{ readonly computer: string; readonly name: string }>,
) => {
  const kept = new Set(live.map(keyOf));
  return saved.filter((key) => !kept.has(key));
};

export const blockOf = (
  online: boolean,
  instance: Instance | null,
): Block | null => {
  if (instance === null) return 'NotRunning';
  if (!online) return 'Offline';
  if (instance.status?._tag !== 'Ready') return 'NotRunning';
  if (!instance.reachable) return 'Away';
  return null;
};

export const statusLineOf = (status: PluginStatus | null) => {
  if (status === null) return 'No report yet';
  switch (status._tag) {
    case 'Preparing':
      return 'Preparing';
    case 'Starting':
      return status.line === null ? 'Starting' : `Starting: ${status.line}`;
    case 'Ready':
      return 'Ready';
    case 'Failed':
      return `Failed: ${status.why}`;
    case 'Stopped':
      return 'Stopped';
  }
};

export const instanceLineOf = (online: boolean, instance: Instance) => {
  if (!online) return 'You’re offline';
  if (instance.status?._tag === 'Ready' && !instance.reachable)
    return `${instance.computerName} is offline`;
  return statusLineOf(instance.status);
};

export const toneOf = (instance: Instance): Tone => {
  switch (instance.status?._tag) {
    case 'Ready':
      return 'ready';
    case 'Preparing':
    case 'Starting':
      return 'busy';
    case 'Failed':
      return 'failed';
    default:
      return 'idle';
  }
};

export const isStale = (online: boolean, instance: Instance) =>
  !online || (instance.status?._tag === 'Ready' && !instance.reachable);

export const instanceOf = ({ model }: Data, key: string) =>
  model.instances.find((each) => keyOf(each) === key) ?? null;

export const canStart = ({ model }: Data) =>
  model.online && model.instances.some((each) => blockOf(true, each) === null);

export const chatsPropsOf = (data: Data) => ({
  instances: data.model.instances,
  online: data.model.online,
  current: currentOf(data),
});

export const listsChats = (data: Data) => data.model.instances.length > 0;

export const chatPropsOf = (data: Data, key: string) => {
  const instance = instanceOf(data, key);
  return {
    computerName: instance?.computerName ?? 'its Computer',
    block: blockOf(data.model.online, instance),
    status: statusLineOf(instance?.status ?? null),
    failed: instance?.status?._tag === 'Failed',
    savedAt: data.model.savedAt,
  };
};

export const newChatPropsOf = ({ model }: Data) => ({
  instances: model.instances,
  online: model.online,
});

export const currentOf = (data: Data) =>
  data.state._tag === 'Chatting'
    ? { key: data.state.key, chat: data.state.chat }
    : null;

type McpAt = {
  readonly computer: string;
  readonly plugin: string;
  readonly instance: string;
};

export const mcpKey = (mcp: McpAt) =>
  `${mcp.computer}/${mcp.plugin}/${mcp.instance}`;

export const byPlugin = <M extends McpAt & { readonly about: string }>(
  mcps: ReadonlyArray<M>,
) => {
  const groups = new Map<
    string,
    { plugin: string; about: string; mcps: M[] }
  >();
  for (const mcp of mcps) {
    const group = groups.get(mcp.plugin) ?? {
      plugin: mcp.plugin,
      about: mcp.about,
      mcps: [],
    };
    group.mcps.push(mcp);
    groups.set(mcp.plugin, group);
  }
  return [...groups.values()];
};

export const picksFrom = <M extends McpAt & { readonly available: boolean }>(
  mcps: ReadonlyArray<M>,
  keys: ReadonlyArray<string>,
) =>
  mcps
    .filter((mcp) => mcp.available && keys.includes(mcpKey(mcp)))
    .map(({ computer, plugin, instance }) => ({ computer, plugin, instance }));

export const isPicked = (picked: ReadonlyArray<McpAt>, mcp: McpAt) =>
  picked.some((each) => mcpKey(each) === mcpKey(mcp));

export const mcpCountOf = (count: number) =>
  count === 1 ? '1 MCP' : `${count === 0 ? 'No' : count} MCPs`;

export const webFrom = (values: ReadonlyArray<string>): WebTools => ({
  search: values.includes('search'),
  fetch: values.includes('fetch'),
});

const webWordOf = (web: WebTools) => {
  if (web.search && web.fetch) return 'Web';
  if (web.search) return 'Web search';
  if (web.fetch) return 'Web pages';
  return null;
};

export const toolsLineOf = (web: WebTools, mcps: number) => {
  const word = webWordOf(web);
  if (word === null) return mcpCountOf(mcps);
  return mcps === 0 ? word : `${word} · ${mcpCountOf(mcps)}`;
};

export const startingOf = ({ model }: Data) =>
  model.starting === null ? [] : [model.starting];
