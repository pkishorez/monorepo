import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import type { Plugin } from '../../../../server/rpc/heartbeat/contract/index.js';
import {
  listedOf,
  pluginKeys,
  pluginOfKey,
  type PluginsShape,
  routesOf,
  statusesAfter,
  withStatus,
} from './shared/index.js';

type Data = InstanceOf<typeof PluginsShape>;
type Model = Data['model'];

const keptFor = <A>(
  record: Readonly<Record<string, A>>,
  keys: ReadonlyArray<string>,
): Record<string, A> =>
  Object.fromEntries(
    Object.entries(record).filter(([key]) => keys.includes(key)),
  );

const running = (model: Model, plugins: ReadonlyArray<Plugin>) => {
  const next = listedOf(plugins);
  const keys = pluginKeys({ ...model, ...next });
  return {
    ...next,
    statuses: statusesAfter(model, next),
    places: keptFor(model.places, keys),
    said: keptFor(model.said, keys),
  };
};

const told = (model: Model, next: Partial<Model>) => {
  const now = { ...model, ...next };
  return {
    model: next,
    emit: {
      _tag: 'Changed',
      statuses: now.statuses,
      routes: routesOf(now),
    } as const,
  };
};

const isCurrent = (model: Model, key: string) =>
  pluginKeys(model).includes(key);

export const init: InitOf<typeof PluginsShape> = (input) => ({
  model: {
    ...input,
    plugins: {},
    refused: {},
    statuses: {},
    restarts: {},
    hostPort: null,
    places: {},
    said: {},
  },
});

export const updates: UpdatesOf<typeof PluginsShape> = {
  PluginsChanged: ({ plugins }, { model }) =>
    told(model, running(model, plugins)),
  HostOpened: ({ port }) => ({ model: { hostPort: port } }),
  PluginPrepared: ({ key, port, token, uses }, { model }) =>
    isCurrent(model, key)
      ? told(model, {
          places: { ...model.places, [key]: { port, token, uses } },
        })
      : {},
  StatusSet: ({ key, status }, { model }) =>
    isCurrent(model, key)
      ? { model: { said: { ...model.said, [key]: status } } }
      : {},
  StatusChanged: ({ key, status }, { model }) =>
    isCurrent(model, key)
      ? told(model, {
          statuses: withStatus(model.statuses, pluginOfKey(key), status),
        })
      : {},
  ReportRequested: () => ({ emit: { _tag: 'ReportRequested' } }),
  RestartRequested: ({ plugin }, { model }) => {
    if (!Object.hasOwn(model.plugins, plugin)) return {};
    const restarts = {
      ...model.restarts,
      [plugin]: (model.restarts[plugin] ?? 0) + 1,
    };
    const keys = pluginKeys({ ...model, restarts });
    return told(model, {
      restarts,
      statuses: model.plugins[plugin]!.running
        ? withStatus(model.statuses, plugin, { _tag: 'Preparing' })
        : model.statuses,
      places: keptFor(model.places, keys),
      said: keptFor(model.said, keys),
    });
  },
};
