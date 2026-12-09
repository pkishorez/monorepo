import { Clock, Effect } from 'effect';
import { Authz } from '@kestack/auth-toolkit';
import { isOnline } from '@kestack/connect/heartbeat';
import { statusOf } from '@kestack/connect-plugin';
import { PACKAGES_PATH } from '@kestack/connect-plugin/packages';
import {
  mayReach,
  type PageAt,
  type PageCode,
  pageOfHost,
  placeOfConnect,
  pluginKey,
  type Reached,
  type ReachedComputer,
  type ReachedPlugin,
  samePlace,
  type Uses,
} from '@kestack/connect-plugin/page';
import { NotAPage, ReachApi } from '../contract/index.js';
import {
  Collection,
  type CollectionCalls,
  type CollectionEntry,
} from '../../../services/collection/contract/index.js';
import {
  Connections,
  type KeptConnection,
} from '../../../services/connections/contract/index.js';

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

const packagesAt = (base: string, hash: string) =>
  `${base.replace(/\/+$/, '')}${PACKAGES_PATH}/${hash}`;

const pageEntry = (
  page: PageAt,
  catalog: CollectionCalls,
): CollectionEntry | null => {
  const entry = catalog.entry(page.plugin);
  return entry === null || (entry.owner ?? null) !== page.owner ? null : entry;
};

const pluginsOf = (
  catalog: CollectionCalls,
  kept: KeptConnection,
  caller: string,
  uses: Uses,
): Array<ReachedPlugin> =>
  catalog
    .pluginsOn(kept)
    .filter(({ plugin }) => mayReach(caller, uses, plugin))
    .map(({ plugin, entry }) => ({
      plugin,
      hash: entry.hash,
      status: statusOf(kept.statuses, plugin),
    }));

const computerOf = (
  kept: KeptConnection,
  caller: string,
  at: number,
  plugins: ReadonlyArray<ReachedPlugin>,
): Effect.Effect<ReachedComputer> =>
  Effect.map(
    Effect.promise(() => pluginKey(kept.key, caller)),
    (key) => ({
      id: kept.id,
      name: kept.displayName ?? kept.name,
      reachable: kept.url !== null && isOnline(kept, at),
      url: kept.url,
      key,
      plugins: [...plugins],
    }),
  );

const official = (
  page: PageAt,
  connect: string,
  catalog: CollectionCalls,
  kept: ReadonlyArray<KeptConnection>,
  at: number,
): Effect.Effect<Reached> => {
  const entry = pageEntry(page, catalog);
  const uses = entry?.uses ?? NO_USES;
  const code: PageCode | null =
    entry === null
      ? null
      : {
          hash: entry.hash,
          base: packagesAt(
            (entry.owner ?? null) === null ? connect : entry.url,
            entry.hash,
          ),
          withKey: false,
          files: { ...entry.files },
        };
  return Effect.map(
    Effect.forEach(kept, (connection) =>
      computerOf(
        connection,
        page.plugin,
        at,
        pluginsOf(catalog, connection, page.plugin, uses),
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
        const collection = yield* Collection;
        if (
          page.owner !== null &&
          page.owner !== (yield* collection.owner(principal))
        )
          return yield* new NotAPage({ origin: asked.origin ?? '' });
        const connections = yield* Connections;
        const catalog = yield* collection.of(principal);
        const kept = yield* connections.list(principal);
        const at = yield* Clock.currentTimeMillis;
        return yield* official(page, asked.connect, catalog, kept, at);
      }),
  });
