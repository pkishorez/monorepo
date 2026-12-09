import { Clock, Effect } from 'effect';
import { Authz } from '@kestack/auth-toolkit';
import { isOnline, type LocalPlugin } from '@kestack/connect/heartbeat';
import { statusOf } from '@kestack/connect-plugin';
import {
  computerTag,
  mayReach,
  type PageAt,
  type PageCode,
  pageOfHost,
  placeOfConnect,
  pluginKey,
  type Reached,
  type ReachedComputer,
  type ReachedInstance,
  samePlace,
  type Uses,
} from '@kestack/connect-plugin/page';
import { NotAPage, ReachApi } from '../contract/index.js';
import {
  Catalog,
  type CatalogCalls,
} from '../../../services/catalog/contract/index.js';
import {
  Connections,
  type KeptConnection,
} from '../../../services/connections/contract/index.js';

const LOCAL_INSTANCE = 'default';

const NO_USES: Uses = [];

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname;
  } catch {
    return null;
  }
};

export const pageOfOrigin = (
  connect: string,
  origin: string | null,
): PageAt | null => {
  const connectHost = hostOf(connect);
  const pageHost = origin === null ? null : hostOf(origin);
  const place = connectHost === null ? null : placeOfConnect(connectHost);
  const page = pageHost === null ? null : pageOfHost(pageHost);
  return place === null || page === null || !samePlace(place, page)
    ? null
    : page;
};

const packagesAt = (registry: string, hash: string) =>
  `${registry.replace(/\/+$/, '')}/registry/packages/${hash}`;

const instancesOf = (
  catalog: CatalogCalls,
  kept: KeptConnection,
  caller: string,
  uses: Uses,
): Array<ReachedInstance> =>
  catalog
    .instancesOn(kept)
    .filter(({ plugin }) => mayReach(caller, uses, plugin))
    .map(({ plugin, name, entry }) => ({
      plugin,
      name,
      hash: entry.hash,
      status: statusOf(kept.statuses, plugin, name),
    }));

const computerOf = (
  kept: KeptConnection,
  caller: string,
  at: number,
  instances: ReadonlyArray<ReachedInstance>,
): Effect.Effect<ReachedComputer> =>
  Effect.map(
    Effect.promise(() => pluginKey(kept.key, caller)),
    (key) => ({
      id: kept.id,
      name: kept.displayName ?? kept.name,
      reachable: kept.url !== null && isOnline(kept, at),
      url: kept.url,
      key,
      instances: [...instances],
    }),
  );

const official = (
  page: PageAt,
  connect: string,
  catalog: CatalogCalls,
  kept: ReadonlyArray<KeptConnection>,
  at: number,
): Effect.Effect<Reached> => {
  const entry = catalog.entry(page.plugin);
  const uses = entry?.uses ?? NO_USES;
  const code: PageCode | null =
    entry === null
      ? null
      : {
          hash: entry.hash,
          base: packagesAt(connect, entry.hash),
          withKey: false,
          files: { ...entry.files },
        };
  return Effect.map(
    Effect.forEach(kept, (connection) =>
      computerOf(
        connection,
        page.plugin,
        at,
        instancesOf(catalog, connection, page.plugin, uses),
      ),
    ),
    (computers) => ({
      plugin: page.plugin,
      title: entry?.title ?? page.plugin,
      code,
      computers,
    }),
  );
};

const findLocal = (
  tag: string,
  name: string,
  kept: ReadonlyArray<KeptConnection>,
) =>
  Effect.gen(function* () {
    for (const connection of kept) {
      if ((yield* Effect.promise(() => computerTag(connection.id))) !== tag)
        continue;
      const local = connection.locals.find((each) => each.name === name);
      return local === undefined ? null : { connection, local };
    }
    return null;
  });

const ownInstance = (
  connection: KeptConnection,
  local: LocalPlugin,
): ReachedInstance => ({
  plugin: local.name,
  name: LOCAL_INSTANCE,
  hash: local.hash,
  status: statusOf(connection.statuses, local.name, LOCAL_INSTANCE),
});

const localPage = (
  page: PageAt & { readonly computer: string },
  catalog: CatalogCalls,
  kept: ReadonlyArray<KeptConnection>,
  at: number,
): Effect.Effect<Reached> =>
  Effect.gen(function* () {
    const found = yield* findLocal(page.computer, page.plugin, kept);
    if (found === null)
      return {
        plugin: page.plugin,
        title: page.plugin,
        code: null,
        computers: [],
      };
    const { connection, local } = found;
    const computer = yield* computerOf(connection, local.name, at, [
      ownInstance(connection, local),
      ...instancesOf(catalog, connection, local.name, local.uses),
    ]);
    return {
      plugin: local.name,
      title: local.title,
      code:
        connection.url === null
          ? null
          : {
              hash: local.hash,
              base: packagesAt(connection.url, local.hash),
              withKey: true,
              files: { ...local.files },
            },
      computers: [computer],
    };
  });

export const reachHandlers = (asked: {
  readonly connect: string;
  readonly origin: string | null;
}) =>
  ReachApi.toLayer({
    Reach: () =>
      Effect.gen(function* () {
        const page = pageOfOrigin(asked.connect, asked.origin);
        if (page === null)
          return yield* new NotAPage({ origin: asked.origin ?? '' });
        const principal = yield* Authz.User;
        const connections = yield* Connections;
        const catalog = yield* Catalog;
        const kept = yield* connections.list(principal);
        const at = yield* Clock.currentTimeMillis;
        return page.computer === null
          ? yield* official(page, asked.connect, catalog, kept, at)
          : yield* localPage(
              { ...page, computer: page.computer },
              catalog,
              kept,
              at,
            );
      }),
  });
