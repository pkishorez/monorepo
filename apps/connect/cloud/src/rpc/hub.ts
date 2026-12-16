import { Effect } from 'effect';
import { Authz } from '@kestack/auth-toolkit';
import {
  belowMinimum,
  statusOf,
} from '@kestack/connect-plugin-contract/shared';
import { UpdateFailed } from '@kestack/connect-cloud-contract/update';
import {
  type Connection,
  ConnectionNotFound,
  HubApi,
  type PluginEntry,
  PluginNotFound,
  PluginOff,
  ReloadFailed,
} from '@kestack/connect-cloud-contract/hub';
import {
  officialAppOf,
  releaseOf,
} from '@kestack/connect-cloud-contract/releases';
import { runOf } from './runs.js';
import {
  behindOf,
  type Computer,
  type Forwarder,
  type Newest,
  type Store,
} from '../services/index.js';

const titleOf = (plugin: string, { title }: { readonly title: string }) =>
  title === '' || title === plugin ? null : title;

const userId = Effect.map(Authz.User, (principal) => principal.user.id);

const connectionOf =
  (list: ReadonlyArray<PluginEntry>, minCli: string | null) =>
  (computer: Computer): Connection => ({
    id: computer.id,
    name: computer.name,
    displayName: computer.displayName,
    version: computer.version,
    lastSeen: computer.lastSeen,
    outdated: belowMinimum(computer.version, minCli),
    kind: computer.kind,
    plugins: list.map((entry) => {
      const { runner, running } = runOf(computer, entry.name);
      const reported = Object.hasOwn(computer.reported, entry.name)
        ? computer.reported[entry.name]!
        : null;
      return {
        plugin: entry.name,
        runner,
        running,
        on: !entry.off.includes(computer.id),
        version: computer.versions[entry.name] ?? null,
        status: statusOf(computer.statuses, entry.name),
        title: reported === null ? null : titleOf(entry.name, reported),
        update: reported?.update ?? null,
        takesLinks: reported?.takesLinks === true,
      };
    }),
  });

const behindOn = (
  list: ReadonlyArray<PluginEntry>,
  computers: ReadonlyArray<Computer>,
  newest: Newest,
) =>
  Object.fromEntries(
    computers.flatMap((computer) => {
      const behind = behindOf(
        computer,
        list
          .filter((entry) => !entry.off.includes(computer.id))
          .map(({ name }) => name),
        newest,
      );
      return behind === undefined ? [] : [[computer.id, behind]];
    }),
  );

export const hubHandlers = (
  store: Store,
  minCli: string | null,
  newest: Newest,
  forwarder: Pick<Forwarder, 'restart' | 'update' | 'nudge'>,
) => {
  const { restart, update, nudge } = forwarder;
  const { releases } = newest;
  const found = (user: string, id: string) =>
    Effect.flatMap(store.computers.find(user, id), (computer) =>
      computer === null
        ? Effect.fail(new ConnectionNotFound({ id }))
        : Effect.succeed(computer),
    );

  const entryOn = (user: string, id: string, plugin: string) =>
    Effect.gen(function* () {
      const computer = yield* found(user, id);
      const entry = (yield* store.plugins.list(user)).find(
        ({ name }) => name === plugin,
      );
      if (entry === undefined)
        return yield* new PluginNotFound({ name: plugin });
      if (entry.off.includes(id)) return yield* new PluginOff({ plugin });
      return computer;
    });

  const run = (id: string, plugin: string, running: boolean) =>
    Effect.gen(function* () {
      const user = yield* userId;
      const computer = yield* entryOn(user, id, plugin);
      yield* store.computers.setRun(user, id, plugin, { running });
      yield* nudge([computer]);
    });

  const nudgeAll = (user: string) =>
    Effect.flatMap(store.computers.list(user), nudge);

  const listing = Effect.gen(function* () {
    const user = yield* userId;
    const plugins = yield* store.plugins.list(user);
    const computers = yield* store.computers.list(user);
    return {
      plugins,
      computers: computers.map(connectionOf(plugins, minCli)),
      behind: behindOn(plugins, computers, newest),
    };
  });

  return HubApi.toLayer({
    List: () => Effect.map(listing, ({ computers }) => computers),
    Listing: () => listing,
    Rename: ({ id, displayName }) =>
      Effect.gen(function* () {
        const renamed = yield* store.computers.rename(
          yield* userId,
          id,
          displayName,
        );
        if (!renamed) return yield* new ConnectionNotFound({ id });
      }),
    Remove: ({ id }) =>
      Effect.gen(function* () {
        const user = yield* userId;
        const computer = yield* store.computers.find(user, id);
        yield* store.computers.remove(user, id);
        if (computer !== null) yield* nudge([computer]);
      }),
    Reorder: ({ ids }) =>
      Effect.flatMap(userId, (user) => store.computers.reorder(user, ids)),
    PluginList: () => Effect.flatMap(userId, store.plugins.list),
    AddPlugin: ({ source, computer }) =>
      Effect.gen(function* () {
        const user = yield* userId;
        const computers = yield* store.computers.list(user);
        const added = yield* store.plugins.add(user, source, {
          reserved: releases.map(({ name }) => name),
          off:
            computer === null
              ? []
              : computers.map(({ id }) => id).filter((id) => id !== computer),
        });
        yield* nudge(computers);
        return added;
      }),
    Releases: () => Effect.succeed(releases.map(officialAppOf)),
    Install: ({ id, plugin, runner }) =>
      Effect.gen(function* () {
        const user = yield* userId;
        const computer = yield* found(user, id);
        if (releaseOf(releases, plugin) === null)
          return yield* new PluginNotFound({ name: plugin });
        const others = (yield* store.computers.list(user))
          .map((each) => each.id)
          .filter((each) => each !== id);
        const entry = yield* store.plugins.install(user, plugin, others, {
          computer: id,
          runner,
        });
        yield* nudge([computer]);
        return entry;
      }),
    RemovePlugin: ({ name }) =>
      Effect.flatMap(userId, (user) =>
        Effect.tap(store.plugins.remove(user, name), () => nudgeAll(user)),
      ),
    TurnOn: ({ id, plugin, runner }) =>
      Effect.gen(function* () {
        const user = yield* userId;
        const computer = yield* found(user, id);
        yield* store.plugins.turnOn(user, plugin, id, runner);
        yield* nudge([computer]);
      }),
    TurnOff: ({ id, plugin }) =>
      Effect.gen(function* () {
        const user = yield* userId;
        const computer = yield* found(user, id);
        const every = (yield* store.computers.list(user)).map(
          (each) => each.id,
        );
        yield* store.plugins.turnOff(user, plugin, id, every);
        yield* nudge([computer]);
      }),
    Stop: ({ id, plugin }) => run(id, plugin, false),
    Start: ({ id, plugin }) => run(id, plugin, true),
    Reload: ({ id, plugin }) =>
      Effect.gen(function* () {
        const computer = yield* entryOn(yield* userId, id, plugin);
        yield* Effect.mapError(
          restart(computer, plugin),
          (why) => new ReloadFailed({ why }),
        );
      }),
    Update: ({ id }) =>
      Effect.gen(function* () {
        const computer = yield* found(yield* userId, id);
        const restart =
          newest.cli !== null && belowMinimum(computer.version, newest.cli);
        return yield* Effect.mapError(
          update(computer, restart),
          (why) => new UpdateFailed({ why }),
        );
      }),
  });
};
