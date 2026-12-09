import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import type { Instance } from '../../../../server/rpc/heartbeat/contract/index.js';
import {
  idOf,
  idOfKey,
  instanceKeys,
  listedOf,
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

const running = (model: Model, instances: ReadonlyArray<Instance>) => {
  const next = listedOf(instances);
  const keys = instanceKeys({ ...model, ...next });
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
  instanceKeys(model).includes(key);

export const init: InitOf<typeof PluginsShape> = (input) => ({
  model: {
    ...input,
    instances: {},
    refused: {},
    statuses: {},
    restarts: {},
    hostPort: null,
    places: {},
    said: {},
  },
});

export const updates: UpdatesOf<typeof PluginsShape> = {
  InstancesChanged: ({ instances }, { model }) =>
    told(model, running(model, instances)),
  HostOpened: ({ port }) => ({ model: { hostPort: port } }),
  InstancePrepared: ({ key, port, token, uses }, { model }) =>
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
          statuses: withStatus(model.statuses, idOfKey(key), status),
        })
      : {},
  ReportRequested: () => ({ emit: { _tag: 'ReportRequested' } }),
  RestartRequested: ({ plugin, name }, { model }) => {
    const id = idOf(plugin, name);
    if (!Object.hasOwn(model.instances, id)) return {};
    const restarts = { ...model.restarts, [id]: (model.restarts[id] ?? 0) + 1 };
    const keys = instanceKeys({ ...model, restarts });
    return told(model, {
      restarts,
      statuses: model.instances[id]!.running
        ? withStatus(model.statuses, id, { _tag: 'Preparing' })
        : model.statuses,
      places: keptFor(model.places, keys),
      said: keptFor(model.said, keys),
    });
  },
};
