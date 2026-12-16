import { join } from 'node:path';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { PluginRun } from '@kestack/connect-cloud-contract/heartbeat';
import type {
  PluginStatus,
  ReportedPlugin,
  Runner,
  Statuses,
} from '@kestack/connect-plugin-contract/shared';
import type { PluginsShape, Switched } from './shape.js';

type Data = InstanceOf<typeof PluginsShape>;
type Model = Data['model'];

export const listedOf = (
  given: ReadonlyArray<PluginRun>,
): Record<string, PluginRun> =>
  Object.fromEntries(
    given.filter((run) => run.on).map((run) => [run.plugin, run]),
  );

export const keyOf = (plugin: string, version: string, restarts = 0) =>
  `${plugin}@${version}#${restarts}`;

export const pluginOfKey = (key: string) => key.slice(0, key.indexOf('@'));

export const keyFor = (
  model: Pick<Model, 'runs' | 'taken' | 'restarts'>,
  plugin: string,
) => {
  const run = model.runs[plugin];
  const taken = model.taken[plugin];
  return run === undefined || !run.running || taken === undefined
    ? null
    : keyOf(plugin, taken.release.version, model.restarts[plugin] ?? 0);
};

export const pluginKeys = (model: Pick<Model, 'runs' | 'taken' | 'restarts'>) =>
  Object.keys(model.runs)
    .map((plugin) => keyFor(model, plugin))
    .filter((key) => key !== null);

export const releaseKeys = (
  model: Pick<Model, 'runs' | 'restarts' | 'updatesAsked'>,
) =>
  Object.values(model.runs)
    .filter((run) => run.running)
    .map(
      (run) =>
        `${run.plugin} ${model.restarts[run.plugin] ?? 0} ${model.updatesAsked} ${JSON.stringify(run.source)}`,
    );

export const runningPlugins = (model: Pick<Model, 'runs'>) =>
  Object.values(model.runs)
    .filter((run) => run.running)
    .map((run) => run.plugin);

export const takesNewest = (model: Model, plugin: string) =>
  model.taken[plugin] === undefined ||
  model.taking.includes(plugin) ||
  model.forced.includes(plugin) ||
  model.runs[plugin]?.source._tag === 'Folder';

export const switchedOf = (before: Model, after: Model): Switched => ({
  switched: Object.keys(after.taken).filter(
    (plugin) =>
      before.taken[plugin]?.release.version !==
      after.taken[plugin]?.release.version,
  ),
  held: Object.keys(after.runs).flatMap((plugin) => {
    const why = after.updates[plugin] ?? after.unavailable[plugin];
    return why === undefined ? [] : [{ plugin, why }];
  }),
});

export const pluginOfReleaseKey = (key: string) =>
  key.slice(0, key.indexOf(' '));

export const homeOf = (model: Pick<Model, 'home'>, plugin: string) => {
  const folder = join(model.home, 'plugins', plugin);
  return {
    folder,
    data: join(folder, 'data'),
    log: join(folder, 'plugin.log'),
  };
};

const PREPARING: PluginStatus = { _tag: 'Preparing' };
const STOPPED: PluginStatus = { _tag: 'Stopped' };

export const statusOf = (model: Model, plugin: string): PluginStatus => {
  const run = model.runs[plugin];
  if (run !== undefined && !run.running) return STOPPED;
  if (Object.hasOwn(model.unavailable, plugin))
    return { _tag: 'Failed', why: model.unavailable[plugin]! };
  return model.statuses[plugin] ?? PREPARING;
};

export const statusesOf = (model: Model): Statuses =>
  Object.fromEntries(
    Object.keys(model.runs).map((plugin) => [plugin, statusOf(model, plugin)]),
  );

export const reportedOf = (model: Model): Record<string, ReportedPlugin> =>
  Object.fromEntries(
    Object.keys(model.runs).map((plugin) => {
      const release = model.taken[plugin]?.release;
      const update = model.updates[plugin];
      return [
        plugin,
        {
          version: release?.version ?? '',
          title: release?.title ?? plugin,
          ...(release?.reach == null ? {} : { reach: release.reach }),
          ...(release?.takesLinks === true ? { takesLinks: true } : {}),
          ...(release?.actions === undefined
            ? {}
            : { actions: release.actions }),
          status: statusOf(model, plugin),
          update: update ?? null,
        },
      ];
    }),
  );

export const routesOf = (model: Model) =>
  Object.fromEntries(
    Object.entries(model.taken)
      .filter(([plugin]) => Object.hasOwn(model.runs, plugin))
      .map(([plugin, { release }]) => {
        const key = keyFor(model, plugin);
        const place = key === null ? undefined : model.places[key];
        return [
          plugin,
          {
            folder: release.folder,
            port: place?.port ?? null,
            token: place?.token ?? null,
          },
        ];
      }),
  );

export const runnerFor = (
  picked: Runner,
  runs: ReadonlyArray<Runner> | undefined,
): Runner | null => {
  if (runs === undefined || runs.includes(picked)) return picked;
  return picked === 'process' ? (runs[0] ?? null) : null;
};

export const saidOf = (model: Pick<Model, 'said'>, key: string) =>
  model.said[key] ?? null;

export const pluginInputOf = (model: Model, key: string) => {
  const plugin = pluginOfKey(key);
  const { release, fresh } = model.taken[plugin]!;
  return {
    plugin,
    version: release.version,
    folder: release.folder,
    minCli: release.minCli,
    checks: release.checks === true,
    tables: release.tables,
    keys: release.keys ?? [],
    fresh,
    runner: runnerFor(model.runs[plugin]!.runner, release.runs),
    computer: model.computer,
    computerId: model.computerId,
    cli: model.version,
    home: homeOf(model, plugin),
  };
};

export const credentialOf = (model: Pick<Model, 'runs'>, key: string): string =>
  model.runs[pluginOfKey(key)]?.credential ?? '';

export const heldLine = (
  plugin: string,
  version: string,
  breaks: ReadonlyArray<string>,
) =>
  `${version} not taken: it can't read the data ${plugin} keeps here (${breaks[0] ?? 'its tables changed'}); run ke-connect update ${plugin} --force to take it and set that data aside`;

export const missingLine = (version: string, missing: ReadonlyArray<string>) =>
  `${version} not taken yet: ${missing.join(' ')}`;
