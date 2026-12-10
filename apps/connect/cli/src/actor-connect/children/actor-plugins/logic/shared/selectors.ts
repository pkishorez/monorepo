import { join } from 'node:path';
import { Schema } from 'effect';
import type { InstanceOf } from '@kestack/kabuki/types';
import {
  type Plugin,
  type PluginStatus,
  type Statuses,
} from '@kestack/connect-protocol/heartbeat';
import { PluginName } from '@kestack/connect-protocol/package';
import { type Directory } from '@kestack/connect-plugin/host';
import { assetsPath } from '@kestack/connect-plugin/link';
import { directoryFrom } from './directory.js';
import type { PluginsShape } from './shape.js';

type Data = InstanceOf<typeof PluginsShape>;
type Model = Data['model'];
type Seen = Model & Data['props'];

export const seenOf = ({
  model,
  props,
}: Pick<Data, 'model' | 'props'>): Seen => ({
  ...model,
  ...props,
});

export const keyOf = (plugin: Plugin, restarts = 0) =>
  plugin.running
    ? `${plugin.plugin}@${plugin.version.hash}#${restarts}`
    : `${plugin.plugin}@stopped`;

export const pluginOfKey = (key: string) => key.slice(0, key.indexOf('@'));

const isPlugin = Schema.is(PluginName);

export const listedOf = (
  answered: ReadonlyArray<Plugin>,
): Pick<Model, 'plugins' | 'refused'> => {
  const plugins: Record<string, Plugin> = {};
  const refused: Record<string, string> = {};
  for (const plugin of answered) {
    if (isPlugin(plugin.plugin)) plugins[plugin.plugin] = plugin;
    else
      refused[plugin.plugin] =
        `its name, ${JSON.stringify(plugin.plugin)}, is no folder name`;
  }
  return { plugins, refused };
};

const PREPARING: PluginStatus = { _tag: 'Preparing' };
const STOPPED: PluginStatus = { _tag: 'Stopped' };

export const withStatus = (
  statuses: Statuses,
  plugin: string,
  status: PluginStatus,
): Statuses => ({ ...statuses, [plugin]: status });

const keptStatus = (model: Model, plugin: Plugin) => {
  const before = model.plugins[plugin.plugin];
  const kept = model.statuses[plugin.plugin];
  const restarts = model.restarts[plugin.plugin] ?? 0;
  return before !== undefined &&
    kept !== undefined &&
    keyOf(before, restarts) === keyOf(plugin, restarts)
    ? kept
    : plugin.running
      ? PREPARING
      : STOPPED;
};

export const statusesAfter = (
  model: Model,
  next: Pick<Model, 'plugins' | 'refused'>,
): Statuses => {
  let statuses: Statuses = {};
  for (const plugin of Object.values(next.plugins))
    statuses = withStatus(statuses, plugin.plugin, keptStatus(model, plugin));
  for (const [plugin, why] of Object.entries(next.refused))
    statuses = withStatus(statuses, plugin, { _tag: 'Failed', why });
  return statuses;
};

export const saidOf = (model: Pick<Model, 'said'>, key: string) =>
  model.said[key] ?? null;

export const pluginKeys = (model: Pick<Model, 'plugins' | 'restarts'>) =>
  Object.values(model.plugins).map((plugin) =>
    keyOf(plugin, model.restarts[plugin.plugin] ?? 0),
  );

export const homeOf = (model: Pick<Model, 'home'>, plugin: string) => {
  const folder = join(model.home, 'plugins', plugin);
  return { data: join(folder, 'data'), log: join(folder, 'plugin.log') };
};

export const pluginInputOf = (model: Model, key: string) => {
  const plugin = model.plugins[pluginOfKey(key)]!;
  return {
    ...plugin,
    computer: model.computer,
    cli: model.version,
    assets: assetsPath(model.computerId, plugin.plugin),
    home: homeOf(model, plugin.plugin),
  };
};

const NO_USES: ReadonlyArray<string> = [];

export const routesOf = (model: Model) =>
  Object.fromEntries(
    Object.values(model.plugins)
      .filter((plugin) => plugin.running)
      .map((plugin) => {
        const place =
          model.places[keyOf(plugin, model.restarts[plugin.plugin] ?? 0)];
        return [
          plugin.plugin,
          {
            hash: plugin.version.hash,
            port: place?.port ?? null,
            token: place?.token ?? null,
            uses: place?.uses ?? NO_USES,
          },
        ];
      }),
  );

type Listed = Pick<
  Seen,
  'computers' | 'address' | 'statuses' | 'answeredAt' | 'checkedAt'
>;

export const directoryOf = (model: Listed, selfId: string): Directory =>
  directoryFrom({
    self: { id: selfId, address: model.address, statuses: model.statuses },
    computers: model.computers,
    answeredAt: model.answeredAt,
    at: model.checkedAt,
  });

export const keptHashesOf = (model: Pick<Model, 'plugins'>) => [
  ...new Set(Object.values(model.plugins).map(({ version }) => version.hash)),
];
