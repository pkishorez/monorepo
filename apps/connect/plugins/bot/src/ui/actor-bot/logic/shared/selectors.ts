import type { InstanceOf } from '@kestack/kabuki/types';
import {
  atOf,
  type FlatInstance,
  flatOf,
  keyOf,
  type PluginInstances,
  type PluginStatus,
  PluginUi,
} from '@kestack/connect-plugin/ui';
import { BotPlugin, type WebTools } from '@kestack/connect-plugin-bot/api';
import { type BotShape } from './shape.ts';

type Data = InstanceOf<typeof BotShape>;

export type Block = 'Offline' | 'Away' | 'NotRunning';

export type Tone = 'ready' | 'busy' | 'failed' | 'idle';

export interface ChatAt {
  readonly key: string;
  readonly chat: string;
}

export const droppedKeys = (
  saved: ReadonlyArray<string>,
  live: ReadonlyArray<string>,
) => {
  const kept = new Set(live);
  return saved.filter((key) => !kept.has(key));
};

export const liveKeysOf = (instances: PluginInstances) =>
  flatOf(instances).map(keyOf);

export const instancesIn = (instances: PluginInstances | null) =>
  instances === null ? [] : flatOf(instances);

export const blockOf = (
  online: boolean,
  instance: FlatInstance | null,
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

export const instanceLineOf = (online: boolean, instance: FlatInstance) => {
  if (!online) return 'You’re offline';
  if (instance.status?._tag === 'Ready' && !instance.reachable)
    return `${instance.computerName} is offline`;
  return statusLineOf(instance.status);
};

export const toneOf = (instance: FlatInstance): Tone => {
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

export const isStale = (online: boolean, instance: FlatInstance) =>
  !online || (instance.status?._tag === 'Ready' && !instance.reachable);

export const onlineOf = (instances: PluginInstances | null) =>
  instances?.online ?? true;

export const heardOf = ({ data }: Data) => data.instances.value !== null;

export const listedOf = ({ data }: Data) => instancesIn(data.instances.value);

export const canStart = ({ data }: Data) =>
  onlineOf(data.instances.value) &&
  instancesIn(data.instances.value).some(
    (each) => blockOf(true, each) === null,
  );

export const listsChats = (data: Data) => listedOf(data).length > 0;

export const chatsPropsOf = (data: Data) => ({
  keys: listedOf(data).map(keyOf),
  current: openChatOf(data.props.route),
});

export const startingOf = ({ model }: Data) =>
  model.starting === null ? [] : [model.starting];

export const chatRouteOf = ({ key, chat }: ChatAt) =>
  PluginUi.route(BotPlugin, { _tag: 'Chat', ...atOf(key), chat });

export const openChatOf = (route: {
  readonly page?: { readonly _tag: string; readonly [field: string]: unknown };
}): ChatAt | null => {
  const page = route.page;
  if (page?._tag !== 'Chat') return null;
  const { computer, name, chat } = page;
  return typeof computer === 'string' &&
    typeof name === 'string' &&
    typeof chat === 'string'
    ? { key: keyOf({ computer, name }), chat }
    : null;
};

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
