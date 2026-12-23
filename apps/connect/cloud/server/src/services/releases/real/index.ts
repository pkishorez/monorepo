import { Effect, Layer } from 'effect';
import {
  appKey,
  connectKey,
  contentType,
  readReleases,
} from '../bucket/index.ts';
import type { Bucket, ReleaseList } from '../bucket/index.ts';
import { because, connectTable } from '../../../db/index.ts';
import type { ConnectTable } from '../../../db/index.ts';
import { Releases } from '../contract/index.ts';
import type { Versions } from '../contract/index.ts';

const PREFIX = '/releases/';

const { users } = connectTable.entities;

const latestConnect = ({ connect: [newest] }: ReleaseList) =>
  newest === undefined
    ? Effect.die(new Error('No Connect is published yet'))
    : Effect.succeed(newest);

const latestVersions = (list: ReleaseList) =>
  Effect.map(latestConnect(list), ({ version }): Versions => ({
    connect: version,
    apps: Object.fromEntries(
      list.apps.flatMap(({ id, versions: [newest] }) =>
        newest === undefined ? [] : [[id, newest.version]],
      ),
    ),
  }));

const filesIn = ({ connect, apps }: ReleaseList) =>
  new Set([
    ...connect.map(connectKey),
    ...apps.flatMap(({ id, versions }) =>
      versions.flatMap(({ version }) => [
        appKey(id, version, 'app.json'),
        appKey(id, version, 'server.mjs'),
        appKey(id, version, 'ui.mjs'),
      ]),
    ),
  ]);

const savedVersions = (userId: string) =>
  Effect.map(
    users.get({ userId }),
    (known): Versions | null => known?.value.versions ?? null,
  );

const versionsFrom = (userId: string, list: ReleaseList) =>
  Effect.gen(function* () {
    const saved = yield* savedVersions(userId);
    if (saved !== null) return saved;
    const versions = yield* latestVersions(list);
    yield* users.insert({ userId, versions });
    return versions;
  }).pipe(
    Effect.retry({ times: 1, while: because('ItemAlreadyExists') }),
    Effect.orDie,
  );

export const releasesLayer = (bucket: Bucket, site: string) =>
  Layer.effect(Releases)(
    Effect.map(Effect.context<ConnectTable>(), (table): Releases['Service'] => {
      const list = readReleases(bucket);
      const download = (key: string, sha256: string) => ({
        url: new URL(`${PREFIX}${key}`, site).href,
        sha256,
      });
      return {
        seenBy: (userId) =>
          Effect.gen(function* () {
            const released = yield* list;
            const latest = yield* latestVersions(released);
            return {
              yours: (yield* savedVersions(userId)) ?? latest,
              latest,
              apps: released.apps.map(({ id, name, icon, description }) => ({
                id,
                name,
                icon,
                description,
              })),
            };
          }).pipe(Effect.orDie, Effect.provideContext(table)),

        connectFor: (userId) =>
          Effect.gen(function* () {
            const released = yield* list;
            const { connect } = yield* versionsFrom(userId, released);
            const release =
              released.connect.find((one) => one.version === connect) ??
              (yield* latestConnect(released));
            return {
              launcher: release.needsLauncher,
              connect: {
                version: release.version,
                ...download(connectKey(release), release.sha256),
              },
            };
          }).pipe(Effect.provideContext(table)),

        appsFor: (userId, ids) =>
          Effect.gen(function* () {
            if (ids.length === 0) return [];
            const released = yield* list;
            const yours = yield* versionsFrom(userId, released);
            return ids.flatMap((id) => {
              const release = released.apps
                .find((app) => app.id === id)
                ?.versions.find(({ version }) => version === yours.apps[id]);
              if (release === undefined) return [];
              const { version, needs, sha256 } = release;
              return [
                {
                  id,
                  version,
                  needs,
                  manifest: download(
                    appKey(id, version, 'app.json'),
                    sha256['app.json'],
                  ),
                  server: download(
                    appKey(id, version, 'server.mjs'),
                    sha256['server.mjs'],
                  ),
                },
              ];
            });
          }).pipe(Effect.provideContext(table)),

        update: (userId) =>
          Effect.gen(function* () {
            const versions = yield* latestVersions(yield* list);
            yield* users
              .getAndUpdate({ userId }, () => ({ versions }))
              .pipe(
                Effect.catchIf(because('NoItemToUpdate'), () =>
                  users.insert({ userId, versions }),
                ),
                Effect.retry({
                  times: 1,
                  while: because('ItemAlreadyExists'),
                }),
              );
          }).pipe(Effect.orDie, Effect.provideContext(table)),

        file: (path) =>
          Effect.gen(function* () {
            const key = path.slice(PREFIX.length);
            if (!filesIn(yield* list).has(key)) return null;
            const object = yield* Effect.orDie(
              Effect.tryPromise(() => bucket.get(key)),
            );
            return (
              object && { body: object.body, contentType: contentType(key) }
            );
          }),
      };
    }),
  );
