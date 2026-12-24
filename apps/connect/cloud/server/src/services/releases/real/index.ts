import { Effect, Layer } from 'effect';
import { checkNeeds } from '@kestack/connect-contracts/compatibility';
import {
  appKey,
  connectKey,
  contentType,
  readReleases,
} from '@kestack/connect-releases';
import type { Bucket, ReleaseList } from '@kestack/connect-releases';
import { because, connectTable } from '../../../db/index.ts';
import type { ConnectTable } from '../../../db/index.ts';
import { AppUnknown, CannotUpdate, Releases } from '../contract/index.ts';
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

const firstVersions = (list: ReleaseList) =>
  Effect.map(latestConnect(list), ({ version }): Versions => ({
    connect: version,
    apps: {},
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
    const versions = yield* firstVersions(list);
    yield* users.insert({ userId, versions });
    return versions;
  }).pipe(
    Effect.retry({ times: 1, while: because('ItemAlreadyExists') }),
    Effect.orDie,
  );

const changeVersions = (
  userId: string,
  list: ReleaseList,
  changed: (now: Versions) => Versions,
) =>
  users
    .getAndUpdate({ userId }, ({ versions }) => ({
      versions: changed(versions),
    }))
    .pipe(
      Effect.catchIf(because('NoItemToUpdate'), () =>
        Effect.flatMap(firstVersions(list), (versions) =>
          users.insert({ userId, versions: changed(versions) }),
        ),
      ),
      Effect.retry({ times: 1, while: because('ItemAlreadyExists') }),
      Effect.orDie,
      Effect.asVoid,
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
              yours:
                (yield* savedVersions(userId)) ??
                (yield* firstVersions(released)),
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

        appsFor: (userId, apps) =>
          Effect.gen(function* () {
            if (apps.length === 0) return [];
            const released = yield* list;
            const yours = yield* versionsFrom(userId, released);
            return apps.flatMap(({ id, state }) => {
              const release = released.apps
                .find((app) => app.id === id)
                ?.versions.find(({ version }) => version === yours.apps[id]);
              if (release === undefined) return [];
              const { version, needs, sha256 } = release;
              return [
                {
                  id,
                  state,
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

        addApp: (userId, app) =>
          Effect.gen(function* () {
            const released = yield* list;
            const latest = (yield* latestVersions(released)).apps;
            const version = Object.hasOwn(latest, app)
              ? latest[app]
              : undefined;
            if (version === undefined) return yield* new AppUnknown({ app });
            yield* changeVersions(userId, released, ({ connect, apps }) => ({
              connect,
              apps: { [app]: version, ...apps },
            }));
          }).pipe(Effect.provideContext(table)),

        removeApp: (userId, app) =>
          Effect.gen(function* () {
            yield* changeVersions(
              userId,
              yield* list,
              ({ connect, apps: { [app]: _, ...apps } }) => ({ connect, apps }),
            );
          }).pipe(Effect.provideContext(table)),

        update: (userId) =>
          Effect.gen(function* () {
            const released = yield* list;
            const latest = yield* latestVersions(released);
            yield* changeVersions(userId, released, ({ apps }) => ({
              connect: latest.connect,
              apps: Object.fromEntries(
                Object.entries(apps).map(([id, version]) => [
                  id,
                  latest.apps[id] ?? version,
                ]),
              ),
            }));
          }).pipe(Effect.provideContext(table)),

        updateApp: (userId, app) =>
          Effect.gen(function* () {
            const released = yield* list;
            const yours = yield* versionsFrom(userId, released);
            const found = released.apps.find(({ id }) => id === app);
            const newest = found?.versions[0];
            if (newest === undefined || !Object.hasOwn(yours.apps, app))
              return yield* new CannotUpdate({
                message: `Add ${found?.name ?? app} to your Apps first.`,
              });
            const provides = released.connect.find(
              ({ version }) => version === yours.connect,
            )?.provides;
            const fits = checkNeeds(newest.needs, provides ?? {}).every(
              ({ compatibility }) => compatibility === 'compatible',
            );
            if (!fits)
              return yield* new CannotUpdate({
                message: `${found?.name} ${newest.version} needs a newer Connect. Update everything instead.`,
              });
            yield* changeVersions(userId, released, ({ connect, apps }) => ({
              connect,
              apps: Object.hasOwn(apps, app)
                ? { ...apps, [app]: newest.version }
                : apps,
            }));
          }).pipe(Effect.provideContext(table)),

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
