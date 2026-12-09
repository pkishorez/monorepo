import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Schema } from 'effect';
import type { InstanceOf } from '@kestack/kabuki/types';
import {
  type Instance,
  directoryFrom,
  type LocalPlugin,
} from '../../../../../server/rpc/heartbeat/contract/index.js';
import {
  InstanceName,
  type InstanceStatuses,
  PluginName,
  type PluginStatus,
} from '@kestack/connect-plugin';
import { type Directory } from '@kestack/connect-plugin/host';
import { assetsPath } from '@kestack/connect-plugin/link';
import type { Listing, Listings } from '@kestack/connect-registry';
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

export const idOf = (plugin: string, name: string) => `${plugin}/${name}`;

export const keyOf = (instance: Instance, restarts = 0) =>
  instance.running
    ? `${idOf(instance.plugin, instance.name)}@${instance.release.hash}#${restarts}`
    : `${idOf(instance.plugin, instance.name)}@stopped`;

export const idOfKey = (key: string) => key.slice(0, key.indexOf('@'));

const partsOf = (id: string) => {
  const at = id.indexOf('/');
  return { plugin: id.slice(0, at), name: id.slice(at + 1) };
};

const isPlugin = Schema.is(PluginName);
const isInstance = Schema.is(InstanceName);

const refusalOf = (instance: Instance) =>
  !isPlugin(instance.plugin)
    ? `its Plugin's name, ${JSON.stringify(instance.plugin)}, is no folder name`
    : !isInstance(instance.name)
      ? `its name, ${JSON.stringify(instance.name)}, is no folder name`
      : null;

export const listedOf = (
  answered: ReadonlyArray<Instance>,
): Pick<Model, 'instances' | 'refused'> => {
  const instances: Record<string, Instance> = {};
  const refused: Record<string, string> = {};
  for (const instance of answered) {
    const id = idOf(instance.plugin, instance.name);
    const why = refusalOf(instance);
    if (why === null) instances[id] = instance;
    else refused[id] = why;
  }
  return { instances, refused };
};

const PREPARING: PluginStatus = { _tag: 'Preparing' };
const STOPPED: PluginStatus = { _tag: 'Stopped' };

export const withStatus = (
  statuses: InstanceStatuses,
  id: string,
  status: PluginStatus,
): InstanceStatuses => {
  const { plugin, name } = partsOf(id);
  return {
    ...statuses,
    [plugin]: { ...statuses[plugin], [name]: status },
  };
};

const keptStatus = (model: Model, id: string, instance: Instance) => {
  const before = model.instances[id];
  const { plugin, name } = partsOf(id);
  const kept = model.statuses[plugin]?.[name];
  return before !== undefined &&
    kept !== undefined &&
    keyOf(before, model.restarts[id] ?? 0) ===
      keyOf(instance, model.restarts[id] ?? 0)
    ? kept
    : instance.running
      ? PREPARING
      : STOPPED;
};

export const statusesAfter = (
  model: Model,
  next: Pick<Model, 'instances' | 'refused'>,
): InstanceStatuses => {
  let statuses: InstanceStatuses = {};
  for (const [id, instance] of Object.entries(next.instances))
    statuses = withStatus(statuses, id, keptStatus(model, id, instance));
  for (const [id, why] of Object.entries(next.refused))
    statuses = withStatus(statuses, id, { _tag: 'Failed', why });
  return statuses;
};

export const saidOf = (model: Pick<Model, 'said'>, key: string) =>
  model.said[key] ?? null;

export const instanceKeys = (model: Pick<Model, 'instances' | 'restarts'>) =>
  Object.entries(model.instances).map(([id, instance]) =>
    keyOf(instance, model.restarts[id] ?? 0),
  );

export const homeOf = (
  model: Pick<Model, 'home'>,
  plugin: string,
  name: string,
) => {
  const folder = join(model.home, 'plugins', plugin, name);
  return { data: join(folder, 'data'), log: join(folder, 'plugin.log') };
};

export const instanceInputOf = (model: Model, key: string) => {
  const instance = model.instances[idOfKey(key)]!;
  return {
    ...instance,
    computer: model.computer,
    version: model.version,
    assets: assetsPath(model.computerId, instance.plugin, instance.name),
    home: homeOf(model, instance.plugin, instance.name),
  };
};

const NO_USES: ReadonlyArray<string> = [];

export const routesOf = (model: Model) => {
  const isLocal = isLocalIn(model);
  return Object.fromEntries(
    Object.entries(model.instances)
      .filter(([, instance]) => instance.running)
      .map(([id, instance]) => {
        const place = model.places[keyOf(instance, model.restarts[id] ?? 0)];
        const local = isLocal(instance);
        return [
          id,
          {
            hash: instance.release.hash,
            port: place?.port ?? null,
            token: place?.token ?? null,
            uses: local
              ? (localListingOf(model, instance.plugin)?.uses ?? NO_USES)
              : (place?.uses ?? NO_USES),
            local,
          },
        ];
      }),
  );
};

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

const LOCAL_INSTANCE = 'default';

export const localUrlOf = (model: Pick<Model, 'home'>) =>
  pathToFileURL(join(model.home, 'registry')).href;

const isLocalIn = (model: Pick<Model, 'home'>) => {
  const url = localUrlOf(model);
  return (instance: Instance) => instance.release.url === url;
};

export const officialOf = (
  model: Pick<Model, 'instances' | 'home'>,
): ReadonlyArray<Instance> => {
  const isLocal = isLocalIn(model);
  return Object.values(model.instances).filter(
    (instance) => !isLocal(instance),
  );
};

export const officialNamesOf = (
  model: Pick<Seen, 'computers' | 'refused'>,
  official: ReadonlyArray<Instance>,
): ReadonlyArray<string> =>
  [
    ...new Set([
      ...official.map(({ plugin }) => plugin),
      ...Object.keys(model.refused).map((id) => partsOf(id).plugin),
      ...model.computers.flatMap(({ instances }) =>
        instances.map(({ plugin }) => plugin),
      ),
    ]),
  ].sort();

const localInstanceOf =
  (url: string) =>
  ({ name, hash, minConnect }: Listing): Instance => ({
    plugin: name,
    name: LOCAL_INSTANCE,
    runner: 'process',
    running: true,
    release: { hash, url, minConnect },
  });

export const withLocals = (
  model: Pick<Seen, 'computers' | 'refused' | 'home'>,
  official: ReadonlyArray<Instance>,
  locals: Listings,
): ReadonlyArray<Instance> => {
  const taken = new Set(officialNamesOf(model, official));
  return [
    ...official,
    ...locals
      .filter(({ name }) => !taken.has(name))
      .map(localInstanceOf(localUrlOf(model))),
  ];
};

const localListingOf = (model: Pick<Model, 'locals'>, name: string) =>
  model.locals.find((listing) => listing.name === name) ?? null;

const NO_FILES: LocalPlugin['files'] = {};

export const localsOf = (
  model: Pick<Model, 'locals' | 'instances' | 'home'>,
): ReadonlyArray<LocalPlugin> => {
  const isLocal = isLocalIn(model);
  return model.locals
    .filter(({ name, hash }) => {
      const run = model.instances[idOf(name, LOCAL_INSTANCE)];
      return run !== undefined && isLocal(run) && run.release.hash === hash;
    })
    .map(({ name, title, about, hash, uses, files }) => ({
      name,
      title: title ?? name,
      about,
      hash,
      uses: uses ?? NO_USES,
      files: files ?? NO_FILES,
    }));
};

export const keptHashesOf = (model: Pick<Model, 'instances'>) => [
  ...new Set(Object.values(model.instances).map(({ release }) => release.hash)),
];
