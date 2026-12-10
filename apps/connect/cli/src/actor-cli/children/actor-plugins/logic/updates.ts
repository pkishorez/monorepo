import { Equal } from 'effect';
import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import {
  heldLine,
  keyFor,
  listedOf,
  pluginKeys,
  pluginOfKey,
  type PluginsShape,
  type Release,
  reportedOf,
  routesOf,
} from './shared/index.js';

type Data = InstanceOf<typeof PluginsShape>;
type Model = Data['model'];

type Found = {
  readonly plugin: string;
  readonly release: Release;
  readonly last: string | null;
  readonly breaks: ReadonlyArray<string>;
  readonly forced: boolean;
  readonly kept: Release | null;
};

const keptFor = <A>(
  record: Readonly<Record<string, A>>,
  keys: ReadonlyArray<string>,
): Record<string, A> =>
  Object.fromEntries(
    Object.entries(record).filter(([key]) => keys.includes(key)),
  );

const without = <A>(record: Readonly<Record<string, A>>, plugin: string) =>
  Object.fromEntries(
    Object.entries(record).filter(([key]) => key !== plugin),
  ) as Record<string, A>;

const settled = (model: Model, next: Partial<Model>): Partial<Model> => {
  const now = { ...model, ...next };
  const plugins = Object.keys(now.runs);
  const keys = pluginKeys(now);
  return {
    ...next,
    taken: keptFor(now.taken, plugins),
    updates: keptFor(now.updates, plugins),
    unavailable: keptFor(now.unavailable, plugins),
    statuses: Object.fromEntries(
      Object.entries(now.statuses).filter(
        ([plugin]) =>
          keyFor(now, plugin) !== null &&
          keyFor(now, plugin) === keyFor(model, plugin),
      ),
    ),
    places: keptFor(now.places, keys),
    said: keptFor(now.said, keys),
  };
};

const told = (model: Model, next: Partial<Model>) => {
  const now = { ...model, ...next };
  return {
    model: next,
    emit: {
      _tag: 'Changed',
      plugins: reportedOf(now),
      routes: routesOf(now),
    } as const,
  };
};

const changed = (model: Model, next: Partial<Model>) => {
  const after = settled(model, next);
  const now = { ...model, ...after };
  return Equal.equals(
    [now.taken, now.updates, now.unavailable],
    [model.taken, model.updates, model.unavailable],
  )
    ? {}
    : told(model, after);
};

const taking = (
  model: Model,
  plugin: string,
  release: Release,
  fresh: boolean,
  update: string | null,
) =>
  changed(model, {
    taken: { ...model.taken, [plugin]: { release, fresh } },
    updates:
      update === null
        ? without(model.updates, plugin)
        : { ...model.updates, [plugin]: update },
    unavailable: without(model.unavailable, plugin),
  });

const chosen = (model: Model, found: Found) => {
  const { plugin, release, last, breaks, forced, kept } = found;
  if (breaks.length === 0 || release.version === last)
    return taking(model, plugin, release, false, null);
  if (forced) return taking(model, plugin, release, true, null);
  const line = heldLine(plugin, release.version, breaks);
  const current = model.taken[plugin];
  if (current !== undefined && current.release.version !== release.version)
    return taking(model, plugin, current.release, current.fresh, line);
  if (kept !== null) return taking(model, plugin, kept, false, line);
  return changed(model, {
    taken: without(model.taken, plugin),
    updates: without(model.updates, plugin),
    unavailable: { ...model.unavailable, [plugin]: line },
  });
};

const isCurrent = (model: Model, key: string) =>
  pluginKeys(model).includes(key);

export const init: InitOf<typeof PluginsShape> = (input) => ({
  model: {
    ...input,
    runs: {},
    taken: {},
    updates: {},
    unavailable: {},
    statuses: {},
    restarts: {},
    hostPort: null,
    places: {},
    said: {},
  },
});

export const updates: UpdatesOf<typeof PluginsShape> = {
  PluginsListed: ({ plugins }, { model }) => {
    const next = listedOf(plugins);
    return Equal.equals(next, model.runs)
      ? {}
      : told(model, settled(model, { runs: next }));
  },
  ReleaseFound: (found, { model }) =>
    Object.hasOwn(model.runs, found.plugin) ? chosen(model, found) : {},
  ReleaseFailed: ({ plugin, why }, { model }) =>
    !Object.hasOwn(model.runs, plugin) || Object.hasOwn(model.taken, plugin)
      ? {}
      : changed(model, {
          unavailable: { ...model.unavailable, [plugin]: why },
        }),
  HostOpened: ({ port }) => ({ model: { hostPort: port } }),
  PluginPrepared: ({ key, port, token }, { model }) =>
    isCurrent(model, key)
      ? told(model, { places: { ...model.places, [key]: { port, token } } })
      : {},
  StatusSet: ({ key, status }, { model }) =>
    isCurrent(model, key)
      ? { model: { said: { ...model.said, [key]: status } } }
      : {},
  StatusChanged: ({ key, status }, { model }) =>
    isCurrent(model, key)
      ? told(model, {
          statuses: { ...model.statuses, [pluginOfKey(key)]: status },
        })
      : {},
  ReportRequested: () => ({ emit: { _tag: 'ReportRequested' } }),
  RestartRequested: ({ plugin }, { model }) =>
    Object.hasOwn(model.runs, plugin)
      ? told(
          model,
          settled(model, {
            restarts: {
              ...model.restarts,
              [plugin]: (model.restarts[plugin] ?? 0) + 1,
            },
          }),
        )
      : {},
};
