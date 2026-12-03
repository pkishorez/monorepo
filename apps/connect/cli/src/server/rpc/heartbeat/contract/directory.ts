import { Schema } from 'effect';
import {
  type Directory,
  type DirectoryComputer,
  type InstanceStatuses,
  PluginName,
  statusOf,
} from '@kestack/connect-plugin';
import { pluginPath } from '@kestack/connect-plugin/link';
import { ONLINE_WITHIN } from './online.js';
import type { ListedComputer } from './report.js';

export interface DirectorySource {
  readonly self: {
    readonly id: string;
    readonly address: {
      readonly url: string | null;
      readonly key: string;
    } | null;
    readonly statuses: InstanceStatuses;
  };
  readonly computers: ReadonlyArray<ListedComputer>;
  readonly answeredAt: number | null;
  readonly at: number;
}

const isName = Schema.is(PluginName);

const byName = (a: { readonly name: string }, b: { readonly name: string }) =>
  a.name < b.name ? -1 : a.name > b.name ? 1 : 0;

const byPluginThenName = (
  a: { readonly plugin: string; readonly name: string },
  b: { readonly plugin: string; readonly name: string },
) => (a.plugin < b.plugin ? -1 : a.plugin > b.plugin ? 1 : byName(a, b));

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
    instances: listed.instances
      .filter(({ plugin, name }) => isName(plugin) && isName(name))
      .map((instance) => ({
        plugin: instance.plugin,
        name: instance.name,
        hash: instance.hash,
        about: instance.about,
        mcp: instance.mcp,
        status: isSelf
          ? statusOf(source.self.statuses, instance.plugin, instance.name)
          : instance.status,
        rpcUrl:
          url === null
            ? null
            : `${url}${pluginPath(instance.plugin, instance.name, instance.hash)}`,
        mcpUrl:
          url === null || !instance.mcp
            ? null
            : `${url}${pluginPath(instance.plugin, instance.name, instance.hash, 'mcp')}`,
      }))
      .sort(byPluginThenName),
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
