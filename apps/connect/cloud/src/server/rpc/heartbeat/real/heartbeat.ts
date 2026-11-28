import { Clock, Effect } from 'effect';
import { Authz } from '@kestack/auth-toolkit';
import {
  HeartbeatApi,
  isOnline,
  type ListedComputer,
} from '@kestack/connect/heartbeat';
import {
  Catalog,
  type CatalogCalls,
} from '../../../services/catalog/contract/index.js';
import {
  Connections,
  type KeptConnection,
} from '../../../services/connections/contract/index.js';

const listedOf =
  (catalog: CatalogCalls, at: number) =>
  (kept: KeptConnection): ListedComputer => ({
    id: kept.id,
    name: kept.displayName ?? kept.name,
    url: kept.url,
    key: kept.key,
    lastSeen: kept.lastSeen,
    reachable: kept.url !== null && isOnline(kept, at),
    plugins: Object.fromEntries(
      Object.entries(catalog.enabled(kept.choices)).map(([name, { hash }]) => [
        name,
        { hash, ...catalog.about(name) },
      ]),
    ),
    statuses: kept.statuses,
  });

export const heartbeatHandlers = HeartbeatApi.toLayer({
  Report: (report) =>
    Effect.gen(function* () {
      const principal = yield* Authz.User;
      const connections = yield* Connections;
      const catalog = yield* Catalog;
      const choices = yield* connections.report(principal, report);
      const kept = yield* connections.list(principal);
      const at = yield* Clock.currentTimeMillis;
      return {
        plugins: catalog.enabled(choices),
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
