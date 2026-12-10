import { Schema } from 'effect';
import {
  type Directory,
  type DirectoryComputer,
} from '@kestack/connect-plugin';
import { PluginName } from '@kestack/connect-protocol/package';
import {
  type ListedComputer,
  ONLINE_WITHIN,
  type Statuses,
  statusOf,
} from '@kestack/connect-protocol/heartbeat';
import { pluginPath } from '@kestack/connect-plugin/link';

export interface DirectorySource {
  readonly self: {
    readonly id: string;
    readonly address: {
      readonly url: string | null;
      readonly key: string;
    } | null;
    readonly statuses: Statuses;
  };
  readonly computers: ReadonlyArray<ListedComputer>;
  readonly answeredAt: number | null;
  readonly at: number;
}

const isName = Schema.is(PluginName);

const byName = (a: { readonly name: string }, b: { readonly name: string }) =>
  a.name < b.name ? -1 : a.name > b.name ? 1 : 0;

const byPlugin = (
  a: { readonly plugin: string },
  b: { readonly plugin: string },
) => (a.plugin < b.plugin ? -1 : a.plugin > b.plugin ? 1 : 0);

const entryOf = (
  source: DirectorySource,
  listed: ListedComputer,
  heard: boolean,
): DirectoryComputer => {
  const isSelf = listed.id === source.self.id;
  const own = isSelf ? source.self.address : null;
  const url = own === null ? listed.url : own.url;
  return {
    id: listed.id,
    name: listed.name,
    isSelf,
    reachable: listed.reachable && (isSelf || heard),
    lastSeen: listed.lastSeen,
    url,
    key: own === null ? listed.key : own.key,
    plugins: listed.plugins
      .filter(({ plugin }) => isName(plugin))
      .map((plugin) => ({
        plugin: plugin.plugin,
        hash: plugin.hash,
        about: plugin.about,
        mcp: plugin.mcp,
        status: isSelf
          ? statusOf(source.self.statuses, plugin.plugin)
          : plugin.status,
        rpcUrl:
          url === null
            ? null
            : `${url}${pluginPath(plugin.plugin, plugin.hash)}`,
        mcpUrl:
          url === null || !plugin.mcp
            ? null
            : `${url}${pluginPath(plugin.plugin, plugin.hash, 'mcp')}`,
      }))
      .sort(byPlugin),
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
