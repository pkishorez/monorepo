import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Schema } from 'effect';
import type { InstanceOf } from '@kestack/kabuki/types';
import {
  type Instance,
  directoryFrom,
} from '../../../server/rpc/heartbeat/contract/index.js';
import {
  InstanceName,
  type InstanceStatuses,
  PluginName,
  type PluginStatus,
} from '@kestack/connect-plugin';
import { type Directory } from '@kestack/connect-plugin/host';
import { assetsPath } from '@kestack/connect-plugin/link';
import type { Listing, Listings } from '@kestack/connect-registry';
import type { ConnectShape } from './shape.js';

type Data = InstanceOf<typeof ConnectShape>;
type Model = Data['model'];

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
  model: Pick<Model, 'settings'>,
  plugin: string,
  name: string,
) => {
  const folder = join(model.settings.home, 'plugins', plugin, name);
  return { data: join(folder, 'data'), log: join(folder, 'plugin.log') };
};

export const instanceInputOf = (
  model: Model,
  key: string,
  computerId: string,
) => {
  const instance = model.instances[idOfKey(key)]!;
  return {
    ...instance,
    computer: model.connection.name,
    version: model.connection.version,
    assets: assetsPath(computerId, instance.plugin, instance.name),
    home: homeOf(model, instance.plugin, instance.name),
  };
};

export const routesOf = (model: Model) =>
  Object.fromEntries(
    Object.entries(model.instances)
      .filter(([, instance]) => instance.running)
      .map(([id, instance]) => {
        const place = model.places[keyOf(instance, model.restarts[id] ?? 0)];
        return [
          id,
          {
            hash: instance.release.hash,
            port: place?.port ?? null,
            token: place?.token ?? null,
          },
        ];
      }),
  );

type Listed = Pick<
  Model,
  'computers' | 'address' | 'statuses' | 'answeredAt' | 'checkedAt'
>;

export const directoryOf = (model: Listed, selfId: string): Directory =>
  directoryFrom({
    self: { id: selfId, address: model.address, statuses: model.statuses },
    computers: model.computers,
    answeredAt: model.answeredAt,
    at: model.checkedAt,
  });

const MOST_BACKOFF = 60_000;

export const backoffAfter = (refusals: number, first: number) =>
  refusals <= 1 ? 0 : Math.min(first * 2 ** (refusals - 2), MOST_BACKOFF);

const AGAIN_WITHIN = 60_000;

export const refusalsAfterSignOut = (model: Model, at: number) =>
  model.signIn.at !== null && at - model.signIn.at < AGAIN_WITHIN
    ? model.signIn.refusals + 1
    : 1;

const LOCAL_INSTANCE = 'default';

export const localUrlOf = (model: Pick<Model, 'settings'>) =>
  pathToFileURL(join(model.settings.home, 'registry')).href;

const isLocalIn = (model: Pick<Model, 'settings'>) => {
  const url = localUrlOf(model);
  return (instance: Instance) => instance.release.url === url;
};

export const officialOf = (
  model: Pick<Model, 'instances' | 'settings'>,
): ReadonlyArray<Instance> => {
  const isLocal = isLocalIn(model);
  return Object.values(model.instances).filter(
    (instance) => !isLocal(instance),
  );
};

export const officialNamesOf = (
  model: Pick<Model, 'computers' | 'refused'>,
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
  model: Pick<Model, 'computers' | 'refused' | 'settings'>,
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

export const reportedOf = (
  model: Pick<Model, 'statuses' | 'instances' | 'settings'>,
): InstanceStatuses => {
  const isLocal = isLocalIn(model);
  const locals = new Set(
    Object.values(model.instances)
      .filter(isLocal)
      .map(({ plugin }) => plugin),
  );
  return Object.fromEntries(
    Object.entries(model.statuses).filter(([plugin]) => !locals.has(plugin)),
  );
};

export const keptHashesOf = (model: Pick<Model, 'instances'>) => [
  ...new Set(Object.values(model.instances).map(({ release }) => release.hash)),
];
