import { Equal } from 'effect';
import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import {
  heldLine,
  keyFor,
  listedOf,
  missingLine,
  pluginKeys,
  pluginOfKey,
  type PluginsShape,
  type Release,
  reportedOf,
  routesOf,
  runningPlugins,
  takesNewest,
} from './shared/index.js';

type Data = InstanceOf<typeof PluginsShape>;
type Model = Data['model'];

type Found = {
  readonly plugin: string;
  readonly release: Release;
  readonly last: string | null;
  readonly breaks: ReadonlyArray<string>;
  readonly missing: ReadonlyArray<string>;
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

const without = <A>(record: Readonly<Record<string, A>>, name: string) =>
  Object.fromEntries(
    Object.entries(record).filter(([key]) => key !== name),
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
    taking: now.taking.filter((plugin) => runningPlugins(now).includes(plugin)),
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
  const { plugin, release, last, breaks, missing, forced, kept } = found;
  const current = model.taken[plugin];
  if (
    !takesNewest(model, plugin) &&
    current !== undefined &&
    current.release.version !== release.version
  )
    return {};
  const readable = breaks.length === 0 || release.version === last;
  if ((readable || forced) && missing.length === 0)
    return taking(model, plugin, release, !readable, null);
  const line =
    readable || forced
      ? missingLine(release.version, missing)
      : heldLine(plugin, release.version, breaks);
  if (current !== undefined && current.release.version !== release.version)
    return taking(model, plugin, current.release, current.fresh, line);
  if (kept !== null) return taking(model, plugin, kept, false, line);
  if (readable || forced)
    return taking(model, plugin, release, !readable, null);
  return changed(model, {
    taken: without(model.taken, plugin),
    updates: without(model.updates, plugin),
    unavailable: { ...model.unavailable, [plugin]: line },
  });
};

const taken = <A extends { readonly model?: Partial<Model> }>(
  model: Model,
  answer: A,
  plugin: string,
) =>
  model.taking.includes(plugin)
    ? {
        ...answer,
        model: {
          ...answer.model,
          taking: model.taking.filter((each) => each !== plugin),
        },
      }
    : answer;

const isCurrent = (model: Model, key: string) =>
  pluginKeys(model).includes(key);

const withForced = (
  model: Model,
  answer: { readonly model?: Partial<Model> },
  forced: ReadonlyArray<string>,
) =>
  Equal.equals(forced, model.forced)
    ? answer
    : { ...answer, model: { ...answer.model, forced: [...forced] } };

const unforced = (model: Model, plugin: string) =>
  model.forced.filter((each) => each !== plugin);

const settles = ({ breaks, release, last }: Found) =>
  breaks.length === 0 || release.version === last;

const restarted = (
  model: Model,
  plugins: ReadonlyArray<string>,
  next: Partial<Model> = {},
) => {
  const running = plugins.filter((plugin) => Object.hasOwn(model.runs, plugin));
  const restarts = Object.fromEntries(
    running.map((plugin) => [plugin, (model.restarts[plugin] ?? 0) + 1]),
  );
  return running.length === 0
    ? { model: next }
    : told(
        model,
        settled(model, {
          ...next,
          restarts: { ...model.restarts, ...restarts },
        }),
      );
};

export const init: InitOf<typeof PluginsShape> = (input) => ({
  model: {
    ...input,
    runs: {},
    taken: {},
    updates: {},
    unavailable: {},
    statuses: {},
    restarts: {},
    restartsAsked: {},
    hostPort: null,
    places: {},
    said: {},
    forced: [],
    stored: [],
    taking: [],
    updatesAsked: 0,
  },
  state: { _tag: 'Recovering' },
});

export const recoveringUpdates: UpdatesOf<typeof PluginsShape, 'Recovering'> = {
  Recovered: ({ forced }, { model }) => ({
    model: {
      forced: [
        ...forced,
        ...model.forced.filter((plugin) => !forced.includes(plugin)),
      ],
      stored: [...forced],
    },
    state: { _tag: 'Running' },
  }),
};

export const runningUpdates: UpdatesOf<typeof PluginsShape, 'Running'> = {
  ForcedKept: ({ plugins }) => ({ model: { stored: [...plugins] } }),
};

export const updates: UpdatesOf<typeof PluginsShape> = {
  PluginsListed: ({ plugins }, { model }) => {
    const next = listedOf(plugins);
    return Equal.equals(next, model.runs)
      ? {}
      : told(model, settled(model, { runs: next }));
  },
  ForceAsked: ({ plugin }, { model }) =>
    model.forced.includes(plugin)
      ? {}
      : { model: { forced: [...model.forced, plugin] } },
  ReleaseFound: (found, { model }) =>
    Object.hasOwn(model.runs, found.plugin)
      ? taken(
          model,
          withForced(
            model,
            chosen(model, found),
            settles(found) ? unforced(model, found.plugin) : model.forced,
          ),
          found.plugin,
        )
      : {},
  ReleaseFailed: ({ plugin, why }, { model }) =>
    taken(
      model,
      !Object.hasOwn(model.runs, plugin) || Object.hasOwn(model.taken, plugin)
        ? {}
        : changed(model, {
            unavailable: { ...model.unavailable, [plugin]: why },
          }),
      plugin,
    ),
  UpdateAsked: (_, { model }) => ({
    model: {
      taking: runningPlugins(model),
      updatesAsked: model.updatesAsked + 1,
    },
  }),
  HostOpened: ({ port }) => ({ model: { hostPort: port } }),
  PluginPrepared: ({ key, port, token }, { model }) =>
    isCurrent(model, key)
      ? withForced(
          model,
          told(model, {
            places: { ...model.places, [key]: { port, token } },
          }),
          model.taken[pluginOfKey(key)]?.fresh === true
            ? unforced(model, pluginOfKey(key))
            : model.forced,
        )
      : {},
  StatusSet: ({ key, token, status }, { model }) =>
    isCurrent(model, key)
      ? { model: { said: { ...model.said, [key]: { token, status } } } }
      : {},
  StatusChanged: ({ key, status }, { model }) =>
    isCurrent(model, key)
      ? told(model, {
          statuses: { ...model.statuses, [pluginOfKey(key)]: status },
        })
      : {},
  ReportRequested: () => ({ emit: { _tag: 'ReportRequested' } }),
  RestartRequested: ({ plugin }, { model }) => restarted(model, [plugin]),
  RestartsAsked: ({ counts }, { model }) =>
    restarted(
      model,
      Object.keys(counts).filter(
        (plugin) => counts[plugin] !== model.restartsAsked[plugin],
      ),
      { restartsAsked: counts },
    ),
};
