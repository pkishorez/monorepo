import { Effect } from 'effect';
import { Authz } from '@kestack/auth-toolkit';
import { belowMinimum } from '@kestack/connect-plugin/version-log';
import { statusOf } from '@kestack/connect-plugin';
import { AppApi, type ComputerPlugin } from '../contract/index.js';
import {
  Collection,
  type CollectionCalls,
} from '../../../services/collection/contract/index.js';
import {
  Connections,
  type KeptConnection,
  type PluginsChange,
} from '../../../services/connections/contract/index.js';

const pluginsOf = (
  catalog: CollectionCalls,
  kept: KeptConnection,
): ReadonlyArray<ComputerPlugin> =>
  catalog.pluginsOn(kept).map(({ plugin, runner, running, entry }) => ({
    plugin,
    runner,
    running,
    hash: entry.hash,
    status: statusOf(kept.statuses, plugin),
  }));

const change = <E>(
  id: string,
  rule: (catalog: CollectionCalls) => PluginsChange<E>,
) =>
  Effect.gen(function* () {
    const principal = yield* Authz.User;
    const connections = yield* Connections;
    const catalog = yield* (yield* Collection).of(principal);
    yield* connections.change(principal, id, rule(catalog));
  });

export const appHandlers = (minCli: string | null) =>
  AppApi.toLayer({
    List: () =>
      Effect.gen(function* () {
        const principal = yield* Authz.User;
        const connections = yield* Connections;
        const catalog = yield* (yield* Collection).of(principal);
        const kept = yield* connections.list(principal);
        return kept.map((connection) => ({
          id: connection.id,
          name: connection.name,
          displayName: connection.displayName,
          version: connection.version,
          url: connection.url,
          key: connection.key,
          lastSeen: connection.lastSeen,
          outdated: belowMinimum(connection.version, minCli),
          plugins: pluginsOf(catalog, connection),
        }));
      }),
    Rename: ({ id, displayName }) =>
      Effect.gen(function* () {
        const principal = yield* Authz.User;
        const connections = yield* Connections;
        yield* connections.rename(principal, id, displayName);
      }),
    Remove: ({ id }) =>
      Effect.gen(function* () {
        const principal = yield* Authz.User;
        const connections = yield* Connections;
        yield* connections.remove(principal, id);
      }),
    Collection: () =>
      Effect.gen(function* () {
        const principal = yield* Authz.User;
        const catalog = yield* (yield* Collection).of(principal);
        return catalog.plugins;
      }),
    Yours: () =>
      Effect.gen(function* () {
        const principal = yield* Authz.User;
        return yield* (yield* Collection).yours(principal);
      }),
    Upload: ({ files, tables }) =>
      Effect.gen(function* () {
        const principal = yield* Authz.User;
        return yield* (yield* Collection).upload(principal, { files, tables });
      }),
    Delete: ({ name }) =>
      Effect.gen(function* () {
        const principal = yield* Authz.User;
        yield* (yield* Collection).remove(principal, name);
      }),
    Plugins: ({ id }) =>
      Effect.gen(function* () {
        const principal = yield* Authz.User;
        const connections = yield* Connections;
        const catalog = yield* (yield* Collection).of(principal);
        return pluginsOf(catalog, yield* connections.find(principal, id));
      }),
    TurnOn: ({ id, plugin, runner }) =>
      change(
        id,
        (catalog) => (kept) => catalog.turnOn(kept, { plugin, runner }),
      ),
    TurnOff: ({ id, plugin }) =>
      change(id, (catalog) => (kept) => catalog.turnOff(kept, plugin)),
    Stop: ({ id, plugin }) =>
      change(id, (catalog) => (kept) => catalog.run(kept, plugin, false)),
    Start: ({ id, plugin }) =>
      change(id, (catalog) => (kept) => catalog.run(kept, plugin, true)),
  });
