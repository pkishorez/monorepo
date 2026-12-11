import { Effect } from 'effect';
import { Authz } from '@kestack/auth-toolkit';
import { belowMinimum } from '@kestack/connect-protocol/package';
import { statusOf } from '@kestack/connect-protocol/heartbeat';
import {
  type Connection,
  ConnectionNotFound,
  HubApi,
  type PluginEntry,
  PluginNotFound,
  PluginOff,
  ReloadFailed,
} from '@kestack/connect-protocol/hub';
import { runOf } from './runs.js';
import type { ApiStore, Computer, Restart } from './store.js';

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

export const hubHandlers = (
  store: ApiStore,
  minCli: string | null,
  restart: Restart,
) => {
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
      yield* entryOn(user, id, plugin);
      yield* store.computers.setRun(user, id, plugin, { running });
    });

  return HubApi.toLayer({
    List: () =>
      Effect.gen(function* () {
        const user = yield* userId;
        const list = yield* store.plugins.list(user);
        const computers = yield* store.computers.list(user);
        return computers.map(connectionOf(list, minCli));
      }),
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
      Effect.flatMap(userId, (user) => store.computers.remove(user, id)),
    PluginList: () => Effect.flatMap(userId, store.plugins.list),
    AddPlugin: ({ source }) =>
      Effect.flatMap(userId, (user) => store.plugins.add(user, source)),
    RemovePlugin: ({ name }) =>
      Effect.flatMap(userId, (user) => store.plugins.remove(user, name)),
    TurnOn: ({ id, plugin, runner }) =>
      Effect.gen(function* () {
        const user = yield* userId;
        yield* found(user, id);
        yield* store.plugins.turn(user, plugin, id, true);
        yield* store.computers.setRun(user, id, plugin, { runner });
      }),
    TurnOff: ({ id, plugin }) =>
      Effect.gen(function* () {
        const user = yield* userId;
        yield* found(user, id);
        yield* store.plugins.turn(user, plugin, id, false);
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
  });
};
