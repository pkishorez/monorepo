import { Schema } from 'effect';
import { pluginPath } from '../../../../http/link/contract/index.js';
import {
  type ListedComputer,
  ONLINE_WITHIN,
  PluginName,
  type PluginStatuses,
} from '../../heartbeat/contract/index.js';
import type { Directory, DirectoryComputer } from './host.js';

export interface DirectorySource {
  readonly self: {
    readonly id: string;
    readonly address: {
      readonly url: string | null;
      readonly key: string;
    } | null;
    readonly statuses: PluginStatuses;
  };
  readonly computers: ReadonlyArray<ListedComputer>;
  readonly answeredAt: number | null;
  readonly at: number;
}

const isPluginName = Schema.is(PluginName);

const byName = (a: { readonly name: string }, b: { readonly name: string }) =>
  a.name < b.name ? -1 : a.name > b.name ? 1 : 0;

const entryOf = (
  source: DirectorySource,
  listed: ListedComputer,
  heard: boolean,
): DirectoryComputer => {
  const isSelf = listed.id === source.self.id;
  const own = isSelf ? source.self.address : null;
  const url = own === null ? listed.url : own.url;
  const statuses = isSelf ? source.self.statuses : listed.statuses;
  return {
    id: listed.id,
    name: listed.name,
    isSelf,
    reachable: listed.reachable && (isSelf || heard),
    lastSeen: listed.lastSeen,
    url,
    key: own === null ? listed.key : own.key,
    plugins: Object.entries(listed.plugins)
      .filter(([name]) => isPluginName(name))
      .map(([name, plugin]) => ({
        name,
        hash: plugin.hash,
        about: plugin.about,
        mcp: plugin.mcp,
        status: statuses[name] ?? null,
        rpcUrl: url === null ? null : `${url}${pluginPath(name, plugin.hash)}`,
        mcpUrl:
          url === null || !plugin.mcp
            ? null
            : `${url}${pluginPath(name, plugin.hash, 'mcp')}`,
      }))
      .sort(byName),
  };
};

export const directoryFrom = (source: DirectorySource): Directory => {
  const heard =
    source.answeredAt !== null && source.at - source.answeredAt < ONLINE_WITHIN;
  return {
    computers: source.computers
      .map((listed) => entryOf(source, listed, heard))
      .sort((a, b) => Number(b.isSelf) - Number(a.isSelf) || byName(a, b)),
  };
};
