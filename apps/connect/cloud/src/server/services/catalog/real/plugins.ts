import { Result } from 'effect';
import { PluginNotFound, PluginOff } from '../../../rpc/app/contract/index.js';
import type {
  KeptPlugin,
  KeptPlugins,
} from '../../connections/contract/index.js';
import type {
  CatalogEntries,
  CatalogEntry,
  OfferedPlugin,
  TurnedOn,
} from '../contract/index.js';

export const entryOf = (catalog: CatalogEntries, plugin: string) =>
  Object.hasOwn(catalog, plugin) ? catalog[plugin]! : null;

const isOf = (plugin: string) => (kept: KeptPlugin) => kept.plugin === plugin;

const byPlugin = (a: KeptPlugin, b: KeptPlugin) =>
  a.plugin < b.plugin ? -1 : a.plugin > b.plugin ? 1 : 0;

const byDefault = (plugin: string): KeptPlugin => ({
  plugin,
  runner: 'process',
  running: true,
});

const onByDefault = (catalog: CatalogEntries, kept: KeptPlugins) =>
  Object.entries(catalog)
    .filter(
      ([plugin, entry]) =>
        entry.enabledByDefault &&
        !kept.turnedOff.includes(plugin) &&
        !kept.plugins.some(isOf(plugin)),
    )
    .map(([plugin]) => byDefault(plugin));

export const pluginsOn = (
  catalog: CatalogEntries,
  kept: KeptPlugins,
): ReadonlyArray<OfferedPlugin> =>
  [...kept.plugins, ...onByDefault(catalog, kept)]
    .flatMap((plugin) => {
      const entry = entryOf(catalog, plugin.plugin);
      return entry === null ? [] : [{ ...plugin, entry }];
    })
    .sort(byPlugin);

const found = (
  catalog: CatalogEntries,
  kept: KeptPlugins,
  plugin: string,
): Result.Result<KeptPlugin, PluginNotFound | PluginOff> => {
  if (entryOf(catalog, plugin) === null)
    return Result.fail(new PluginNotFound({ name: plugin }));
  const on = pluginsOn(catalog, kept).find(isOf(plugin));
  return on === undefined
    ? Result.fail(new PluginOff({ plugin }))
    : Result.succeed(on);
};

const without = (kept: KeptPlugins, plugin: string) =>
  kept.plugins.filter((each) => !isOf(plugin)(each));

export const turnedOn = (
  catalog: CatalogEntries,
  kept: KeptPlugins,
  { plugin, runner }: TurnedOn,
): Result.Result<KeptPlugins, PluginNotFound> => {
  if (entryOf(catalog, plugin) === null)
    return Result.fail(new PluginNotFound({ name: plugin }));
  const running = pluginsOn(catalog, kept).find(isOf(plugin))?.running ?? true;
  return Result.succeed({
    plugins: [...without(kept, plugin), { plugin, runner, running }],
    turnedOff: kept.turnedOff.filter((each) => each !== plugin),
  });
};

export const turnedOff = (
  catalog: CatalogEntries,
  kept: KeptPlugins,
  plugin: string,
): Result.Result<KeptPlugins, PluginNotFound | PluginOff> =>
  Result.map(found(catalog, kept, plugin), () => ({
    plugins: without(kept, plugin),
    turnedOff: kept.turnedOff.includes(plugin)
      ? kept.turnedOff
      : [...kept.turnedOff, plugin],
  }));

export const ran = (
  catalog: CatalogEntries,
  kept: KeptPlugins,
  plugin: string,
  running: boolean,
): Result.Result<KeptPlugins, PluginNotFound | PluginOff> =>
  Result.map(found(catalog, kept, plugin), ({ runner }) => ({
    plugins: [...without(kept, plugin), { plugin, runner, running }],
    turnedOff: kept.turnedOff,
  }));

export const pluginsOf = (catalog: CatalogEntries) =>
  Object.entries(catalog)
    .map(([name, entry]: readonly [string, CatalogEntry]) => ({
      name,
      enabledByDefault: entry.enabledByDefault,
      hash: entry.hash,
      line: entry.line ?? '',
      minCli: entry.minCli,
      about: entry.about,
      mcp: entry.mcp,
      title: entry.title ?? name,
      uses: entry.uses ?? [],
    }))
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
