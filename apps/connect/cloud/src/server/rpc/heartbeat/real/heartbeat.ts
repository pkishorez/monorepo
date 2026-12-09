import { Clock, Effect } from 'effect';
import { Authz } from '@kestack/auth-toolkit';
import {
  HeartbeatApi,
  isOnline,
  type ListedComputer,
  type Plugin,
} from '@kestack/connect/heartbeat';
import { statusOf } from '@kestack/connect-plugin';
import {
  Collection,
  type CollectionCalls,
} from '../../../services/collection/contract/index.js';
import {
  Connections,
  type KeptConnection,
} from '../../../services/connections/contract/index.js';

const pluginsOf = (
  catalog: CollectionCalls,
  kept: KeptConnection,
): ReadonlyArray<Plugin> =>
  catalog.pluginsOn(kept).map(({ plugin, runner, running, entry }) => ({
    plugin,
    runner,
    running,
    version: {
      hash: entry.hash,
      url: entry.url,
      minCli: entry.minCli,
      fresh: entry.fresh ?? false,
    },
  }));

const listedOf =
  (catalog: CollectionCalls, at: number) =>
  (kept: KeptConnection): ListedComputer => ({
    id: kept.id,
    name: kept.displayName ?? kept.name,
    url: kept.url,
    key: kept.key,
    lastSeen: kept.lastSeen,
    reachable: kept.url !== null && isOnline(kept, at),
    plugins: catalog.pluginsOn(kept).map(({ plugin, entry }) => ({
      plugin,
      hash: entry.hash,
      about: entry.about,
      mcp: entry.mcp,
      status: statusOf(kept.statuses, plugin),
    })),
  });

export const heartbeatHandlers = HeartbeatApi.toLayer({
  Report: (report) =>
    Effect.gen(function* () {
      const principal = yield* Authz.User;
      const connections = yield* Connections;
      const catalog = yield* (yield* Collection).of(principal);
      const self = yield* connections.report(principal, report);
      const kept = yield* connections.list(principal);
      const at = yield* Clock.currentTimeMillis;
      return {
        plugins: pluginsOf(catalog, self),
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
