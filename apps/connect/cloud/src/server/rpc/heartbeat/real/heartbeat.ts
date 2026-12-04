import { Clock, Effect } from 'effect';
import { Authz } from '@kestack/auth-toolkit';
import {
  HeartbeatApi,
  type Instance,
  isOnline,
  type ListedComputer,
} from '@kestack/connect/heartbeat';
import { statusOf } from '@kestack/connect-plugin';
import {
  Catalog,
  type CatalogCalls,
} from '../../../services/catalog/contract/index.js';
import {
  Connections,
  type KeptConnection,
} from '../../../services/connections/contract/index.js';

const instancesOf = (
  catalog: CatalogCalls,
  kept: KeptConnection,
): ReadonlyArray<Instance> =>
  catalog.instancesOn(kept).map(({ plugin, name, runner, running, entry }) => ({
    plugin,
    name,
    runner,
    running,
    release: {
      hash: entry.hash,
      url: entry.url,
      minConnect: entry.minConnect,
    },
  }));

const listedOf =
  (catalog: CatalogCalls, at: number) =>
  (kept: KeptConnection): ListedComputer => ({
    id: kept.id,
    name: kept.displayName ?? kept.name,
    url: kept.url,
    key: kept.key,
    lastSeen: kept.lastSeen,
    reachable: kept.url !== null && isOnline(kept, at),
    instances: catalog.instancesOn(kept).map(({ plugin, name, entry }) => ({
      plugin,
      name,
      hash: entry.hash,
      about: entry.about,
      mcp: entry.mcp,
      status: statusOf(kept.statuses, plugin, name),
    })),
  });

export const heartbeatHandlers = HeartbeatApi.toLayer({
  Report: (report) =>
    Effect.gen(function* () {
      const principal = yield* Authz.User;
      const connections = yield* Connections;
      const catalog = yield* Catalog;
      const self = yield* connections.report(principal, report);
      const kept = yield* connections.list(principal);
      const at = yield* Clock.currentTimeMillis;
      return {
        instances: instancesOf(catalog, self),
        computers: kept.map(listedOf(catalog, at)),
      };
    }),
  Remove: ({ id }) =>
    Effect.gen(function* () {
      const principal = yield* Authz.User;
      const connections = yield* Connections;
      yield* connections.remove(principal, id);
    }),
});
