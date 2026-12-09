import { Result } from 'effect';
import { PluginNotFound, PluginOff } from '../../../rpc/app/contract/index.js';
import type {
  KeptPlugin,
  KeptPlugins,
} from '../../connections/contract/index.js';
import type {
  CollectionEntries,
  CollectionEntry,
  OfferedPlugin,
  TurnedOn,
} from '../contract/index.js';

export const entryOf = (entries: CollectionEntries, plugin: string) =>
  Object.hasOwn(entries, plugin) ? entries[plugin]! : null;

const isOf = (plugin: string) => (kept: KeptPlugin) => kept.plugin === plugin;

const byPlugin = (a: KeptPlugin, b: KeptPlugin) =>
  a.plugin < b.plugin ? -1 : a.plugin > b.plugin ? 1 : 0;

const byDefault = (plugin: string): KeptPlugin => ({
  plugin,
  runner: 'process',
  running: true,
});

const onByDefault = (entries: CollectionEntries, kept: KeptPlugins) =>
  Object.entries(entries)
    .filter(
      ([plugin, entry]) =>
        entry.enabledByDefault &&
        !kept.turnedOff.includes(plugin) &&
        !kept.plugins.some(isOf(plugin)),
    )
    .map(([plugin]) => byDefault(plugin));

export const pluginsOn = (
  entries: CollectionEntries,
  kept: KeptPlugins,
): ReadonlyArray<OfferedPlugin> =>
  [...kept.plugins, ...onByDefault(entries, kept)]
    .flatMap((plugin) => {
      const entry = entryOf(entries, plugin.plugin);
      return entry === null ? [] : [{ ...plugin, entry }];
    })
    .sort(byPlugin);

const found = (
  entries: CollectionEntries,
  kept: KeptPlugins,
  plugin: string,
): Result.Result<KeptPlugin, PluginNotFound | PluginOff> => {
  if (entryOf(entries, plugin) === null)
    return Result.fail(new PluginNotFound({ name: plugin }));
  const on = pluginsOn(entries, kept).find(isOf(plugin));
  return on === undefined
    ? Result.fail(new PluginOff({ plugin }))
    : Result.succeed(on);
};

const without = (kept: KeptPlugins, plugin: string) =>
  kept.plugins.filter((each) => !isOf(plugin)(each));

export const turnedOn = (
  entries: CollectionEntries,
  kept: KeptPlugins,
  { plugin, runner }: TurnedOn,
): Result.Result<KeptPlugins, PluginNotFound> => {
  if (entryOf(entries, plugin) === null)
    return Result.fail(new PluginNotFound({ name: plugin }));
  const running = pluginsOn(entries, kept).find(isOf(plugin))?.running ?? true;
  return Result.succeed({
    plugins: [...without(kept, plugin), { plugin, runner, running }],
    turnedOff: kept.turnedOff.filter((each) => each !== plugin),
  });
};

export const turnedOff = (
  entries: CollectionEntries,
  kept: KeptPlugins,
  plugin: string,
): Result.Result<KeptPlugins, PluginNotFound | PluginOff> =>
  Result.map(found(entries, kept, plugin), () => ({
    plugins: without(kept, plugin),
    turnedOff: kept.turnedOff.includes(plugin)
      ? kept.turnedOff
      : [...kept.turnedOff, plugin],
  }));

export const ran = (
  entries: CollectionEntries,
  kept: KeptPlugins,
  plugin: string,
  running: boolean,
): Result.Result<KeptPlugins, PluginNotFound | PluginOff> =>
  Result.map(found(entries, kept, plugin), ({ runner }) => ({
    plugins: [...without(kept, plugin), { plugin, runner, running }],
    turnedOff: kept.turnedOff,
  }));

export const pluginsOf = (entries: CollectionEntries) =>
  Object.entries(entries)
    .map(([name, entry]: readonly [string, CollectionEntry]) => ({
      name,
      enabledByDefault: entry.enabledByDefault,
      hash: entry.hash,
      line: entry.line ?? '',
      minCli: entry.minCli,
      about: entry.about,
      mcp: entry.mcp,
      title: entry.title ?? name,
      uses: entry.uses ?? [],
      owner: entry.owner ?? null,
    }))
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
