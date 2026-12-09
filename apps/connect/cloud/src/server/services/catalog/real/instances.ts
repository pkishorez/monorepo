import { Result, Schema } from 'effect';
import { InstanceName } from '@kestack/connect-plugin';
import {
  InstanceExists,
  InstanceNotFound,
  InvalidInstanceName,
  PluginNotFound,
} from '../../../rpc/app/contract/index.js';
import type {
  KeptInstance,
  KeptInstances,
} from '../../connections/contract/index.js';
import type {
  CatalogEntries,
  CatalogEntry,
  InstanceAt,
  NewInstance,
  OfferedInstance,
} from '../contract/index.js';

export const DEFAULT = 'default';

const isInstanceName = Schema.is(InstanceName);

export const entryOf = (catalog: CatalogEntries, plugin: string) =>
  Object.hasOwn(catalog, plugin) ? catalog[plugin]! : null;

const isAt = (at: InstanceAt) => (instance: InstanceAt) =>
  instance.plugin === at.plugin && instance.name === at.name;

const byPluginThenName = (a: InstanceAt, b: InstanceAt) =>
  a.plugin < b.plugin
    ? -1
    : a.plugin > b.plugin
      ? 1
      : a.name < b.name
        ? -1
        : a.name > b.name
          ? 1
          : 0;

const defaultOf = (plugin: string): KeptInstance => ({
  plugin,
  name: DEFAULT,
  runner: 'process',
  running: true,
});

const implicitDefaults = (catalog: CatalogEntries, kept: KeptInstances) =>
  Object.entries(catalog)
    .filter(
      ([plugin, entry]) =>
        entry.enabledByDefault &&
        !kept.deletedDefaults.includes(plugin) &&
        !kept.instances.some(isAt({ plugin, name: DEFAULT })),
    )
    .map(([plugin]) => defaultOf(plugin));

export const instancesOn = (
  catalog: CatalogEntries,
  kept: KeptInstances,
): ReadonlyArray<OfferedInstance> =>
  [...kept.instances, ...implicitDefaults(catalog, kept)]
    .flatMap((instance) => {
      const entry = entryOf(catalog, instance.plugin);
      return entry === null ? [] : [{ ...instance, entry }];
    })
    .sort(byPluginThenName);

const found = (
  catalog: CatalogEntries,
  kept: KeptInstances,
  at: InstanceAt,
): Result.Result<KeptInstance, PluginNotFound | InstanceNotFound> => {
  if (entryOf(catalog, at.plugin) === null)
    return Result.fail(new PluginNotFound({ name: at.plugin }));
  const instance = instancesOn(catalog, kept).find(isAt(at));
  return instance === undefined
    ? Result.fail(new InstanceNotFound(at))
    : Result.succeed(instance);
};

const without = (kept: KeptInstances, at: InstanceAt) =>
  kept.instances.filter((instance) => !isAt(at)(instance));

const withoutDeleted = (kept: KeptInstances, at: InstanceAt) =>
  at.name === DEFAULT
    ? kept.deletedDefaults.filter((plugin) => plugin !== at.plugin)
    : kept.deletedDefaults;

export const added = (
  catalog: CatalogEntries,
  kept: KeptInstances,
  instance: NewInstance,
): Result.Result<
  KeptInstances,
  PluginNotFound | InvalidInstanceName | InstanceExists
> => {
  if (entryOf(catalog, instance.plugin) === null)
    return Result.fail(new PluginNotFound({ name: instance.plugin }));
  if (!isInstanceName(instance.name))
    return Result.fail(new InvalidInstanceName({ name: instance.name }));
  if (instancesOn(catalog, kept).some(isAt(instance)))
    return Result.fail(
      new InstanceExists({ plugin: instance.plugin, name: instance.name }),
    );
  return Result.succeed({
    instances: [
      ...without(kept, instance),
      {
        plugin: instance.plugin,
        name: instance.name,
        runner: instance.runner,
        running: true,
      },
    ],
    deletedDefaults: withoutDeleted(kept, instance),
  });
};

export const removed = (
  catalog: CatalogEntries,
  kept: KeptInstances,
  at: InstanceAt,
): Result.Result<KeptInstances, PluginNotFound | InstanceNotFound> =>
  Result.map(found(catalog, kept, at), () => ({
    instances: without(kept, at),
    deletedDefaults:
      at.name === DEFAULT && !kept.deletedDefaults.includes(at.plugin)
        ? [...kept.deletedDefaults, at.plugin]
        : kept.deletedDefaults,
  }));

export const ran = (
  catalog: CatalogEntries,
  kept: KeptInstances,
  at: InstanceAt,
  running: boolean,
): Result.Result<KeptInstances, PluginNotFound | InstanceNotFound> =>
  Result.map(found(catalog, kept, at), ({ plugin, name, runner }) => ({
    instances: [...without(kept, at), { plugin, name, runner, running }],
    deletedDefaults: kept.deletedDefaults,
  }));

export const pluginsOf = (catalog: CatalogEntries) =>
  Object.entries(catalog)
    .map(([name, entry]: readonly [string, CatalogEntry]) => ({
      name,
      enabledByDefault: entry.enabledByDefault,
      hash: entry.hash,
      line: entry.line ?? '',
      minConnect: entry.minConnect,
      about: entry.about,
      mcp: entry.mcp,
      title: entry.title ?? name,
      uses: entry.uses ?? [],
    }))
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
