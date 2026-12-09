import { Effect } from 'effect';
import { Authz } from '@kestack/auth-toolkit';
import { belowMinimum } from '@kestack/connect-plugin/release-log';
import { statusOf } from '@kestack/connect-plugin';
import { AppApi, type ComputerInstance } from '../contract/index.js';
import {
  Catalog,
  type CatalogCalls,
} from '../../../services/catalog/contract/index.js';
import {
  Connections,
  type InstancesChange,
  type KeptConnection,
} from '../../../services/connections/contract/index.js';

const instancesOf = (
  catalog: CatalogCalls,
  kept: KeptConnection,
): ReadonlyArray<ComputerInstance> =>
  catalog.instancesOn(kept).map(({ plugin, name, runner, running, entry }) => ({
    plugin,
    name,
    runner,
    running,
    hash: entry.hash,
    status: statusOf(kept.statuses, plugin, name),
  }));

const change = <E>(
  id: string,
  rule: (catalog: CatalogCalls) => InstancesChange<E>,
) =>
  Effect.gen(function* () {
    const principal = yield* Authz.User;
    const connections = yield* Connections;
    const catalog = yield* Catalog;
    yield* connections.change(principal, id, rule(catalog));
  });

export const appHandlers = (minConnect: string | null) =>
  AppApi.toLayer({
    List: () =>
      Effect.gen(function* () {
        const principal = yield* Authz.User;
        const connections = yield* Connections;
        const catalog = yield* Catalog;
        const kept = yield* connections.list(principal);
        return kept.map((connection) => ({
          id: connection.id,
          name: connection.name,
          displayName: connection.displayName,
          version: connection.version,
          url: connection.url,
          key: connection.key,
          lastSeen: connection.lastSeen,
          outdated: belowMinimum(connection.version, minConnect),
          instances: instancesOf(catalog, connection),
          trusted: connection.trusted,
          locals: connection.locals.map(({ name, title, about, hash }) => ({
            name,
            title,
            about,
            hash,
          })),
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
    Trust: ({ id, plugin, trusted }) =>
      Effect.gen(function* () {
        const principal = yield* Authz.User;
        const connections = yield* Connections;
        yield* connections.trust(principal, id, plugin, trusted);
      }),
    Catalog: () =>
      Effect.gen(function* () {
        const catalog = yield* Catalog;
        return catalog.plugins;
      }),
    Instances: ({ id }) =>
      Effect.gen(function* () {
        const principal = yield* Authz.User;
        const connections = yield* Connections;
        const catalog = yield* Catalog;
        return instancesOf(catalog, yield* connections.find(principal, id));
      }),
    AddInstance: ({ id, plugin, name, runner }) =>
      change(
        id,
        (catalog) => (kept) => catalog.add(kept, { plugin, name, runner }),
      ),
    DeleteInstance: ({ id, plugin, name }) =>
      change(id, (catalog) => (kept) => catalog.remove(kept, { plugin, name })),
    StopInstance: ({ id, plugin, name }) =>
      change(
        id,
        (catalog) => (kept) => catalog.run(kept, { plugin, name }, false),
      ),
    StartInstance: ({ id, plugin, name }) =>
      change(
        id,
        (catalog) => (kept) => catalog.run(kept, { plugin, name }, true),
      ),
  });
