import { Effect, Layer } from 'effect';
import {
  canRunAppsOf,
  contentType,
  fileKey,
  isNamedByContent,
  isPublic,
  readLatest,
  readRelease,
  readReleasedAt,
  withFilesFrom,
} from '@kestack/connect-releases';
import type { Bucket, Release } from '@kestack/connect-releases';
import { because, connectTable } from '../../../db/index.ts';
import type { ConnectTable, UserRecord } from '../../../db/index.ts';
import { AppNotOffered, Releases } from '../contract/index.ts';

const { users } = connectTable.entities;

type Chosen = Pick<UserRecord, 'release' | 'apps'>;

const NOTHING_CHOSEN: Chosen = { release: null, apps: {} };

const saveRelease = (
  userId: string,
  changed: (chosen: Chosen) => Chosen & { readonly release: string },
) =>
  users.getAndUpdate({ userId }, changed).pipe(
    Effect.catchIf(because('NoItemToUpdate'), () =>
      users.insert({
        userId,
        ...changed(NOTHING_CHOSEN),
        favourites: [],
      }),
    ),
    Effect.retry({ times: 1, while: because('ItemAlreadyExists') }),
    Effect.map(({ value }) => changed(value).release),
    Effect.orDie,
  );

const saveApp = (userId: string, app: string, release: string) =>
  users
    .getAndUpdate({ userId }, ({ apps }) => ({
      apps: { ...apps, [app]: release },
    }))
    .pipe(Effect.orDie, Effect.asVoid);

const releaseOfApp = ({ release, apps }: UserRecord, app: string) =>
  apps[app] ?? release;

const hasApp = ({ apps }: Release, app: string) =>
  apps.some(({ id }) => id === app);

const droppedBy = (next: Release, apps: UserRecord['apps']) =>
  Object.fromEntries(Object.entries(apps).filter(([id]) => !hasApp(next, id)));

const latestInProduction = (production: Bucket) =>
  readLatest(production).pipe(
    Effect.catchCause((cause) =>
      Effect.as(
        Effect.logWarning('Production could not say its latest release', cause),
        null,
      ),
    ),
  );

export const releasesLayer = ({
  bucket: own,
  production,
  site,
}: {
  readonly bucket: Bucket;
  readonly production: Bucket | null;
  readonly site: string;
}) => {
  const bucket = production === null ? own : withFilesFrom(own, production);

  const latest = Effect.flatMap(readLatest(own), (hash) =>
    hash === null
      ? Effect.die(new Error('No release is published yet'))
      : Effect.succeed(hash),
  );

  const first = Effect.gen(function* () {
    const theirs =
      production === null ? null : yield* latestInProduction(production);
    return theirs ?? (yield* latest);
  });

  const known = (hash: string) =>
    Effect.flatMap(readRelease(bucket, hash), (release) =>
      release === null
        ? Effect.die(new Error(`There is no release ${hash}`))
        : Effect.succeed(release),
    );

  const savedUser = (userId: string) =>
    Effect.orDie(users.get({ userId })).pipe(
      Effect.map((user) => user?.value ?? null),
    );

  const saved = (userId: string) =>
    Effect.map(savedUser(userId), (user) => user?.release ?? null);

  const current = (userId: string) =>
    Effect.flatMap(saved(userId), (hash) =>
      hash === null ? Effect.succeed(null) : known(hash),
    );

  const joined = (userId: string) =>
    Effect.gen(function* () {
      const already = yield* saved(userId);
      if (already !== null) return already;
      const joining = yield* first;
      return yield* saveRelease(userId, ({ release, apps }) => ({
        release: release ?? joining,
        apps,
      }));
    });

  const offered = (userId: string, app: string) =>
    Effect.gen(function* () {
      const own = yield* joined(userId);
      const newest = yield* latest;
      const yours = yield* known(own);
      const next = yield* known(newest);
      const canRun = canRunAppsOf(yours, next);
      return {
        latest: canRun && hasApp(next, app) ? newest : null,
        own: !canRun && hasApp(yours, app) ? own : null,
        needsConnect: !canRun && hasApp(next, app),
      };
    });

  const noSuchApp = (app: string) =>
    new AppNotOffered({ message: `There is no App called ${app}.` });

  return Layer.effect(Releases)(
    Effect.map(
      Effect.context<ConnectTable>(),
      (table): Releases['Service'] => ({
        join: (userId) =>
          Effect.provideContext(Effect.flatMap(joined(userId), known), table),

        current: (userId) => Effect.provideContext(current(userId), table),

        latest: Effect.flatMap(latest, known),

        appsOf: (userId, added) =>
          Effect.gen(function* () {
            const user = yield* savedUser(userId);
            if (user === null) return [];
            const picked = added.flatMap((id) => {
              const hash = releaseOfApp(user, id);
              return hash === null ? [] : [{ id, hash }];
            });
            const releases = new Map(
              yield* Effect.forEach(
                new Set(picked.map(({ hash }) => hash)),
                (hash) =>
                  Effect.map(
                    known(hash),
                    (release) => [hash, release] as const,
                  ),
                { concurrency: 'unbounded' },
              ),
            );
            return picked.flatMap(
              ({ id, hash }) =>
                releases.get(hash)?.apps.filter((app) => app.id === id) ?? [],
            );
          }).pipe(Effect.provideContext(table)),

        updateConnect: (userId) =>
          Effect.gen(function* () {
            const newest = yield* latest;
            const next = yield* known(newest);
            const before = yield* current(userId);
            const withItsApps = (release: string) =>
              Object.fromEntries(
                before?.apps.map(({ id }) => [id, release]) ?? [],
              );
            yield* saveRelease(userId, ({ release, apps }) => ({
              release: newest,
              apps: droppedBy(next, {
                ...(release === null ? {} : withItsApps(release)),
                ...apps,
              }),
            }));
          }).pipe(Effect.provideContext(table)),

        updateApp: (userId, app) =>
          Effect.gen(function* () {
            const { latest, needsConnect } = yield* offered(userId, app);
            if (needsConnect)
              return yield* new AppNotOffered({
                message: 'Update Connect first.',
              });
            if (latest === null) return yield* noSuchApp(app);
            yield* saveApp(userId, app, latest);
          }).pipe(Effect.provideContext(table)),

        pickApp: (userId, app) =>
          Effect.gen(function* () {
            const { latest, own, needsConnect } = yield* offered(userId, app);
            const picked = latest ?? own;
            if (picked !== null) return yield* saveApp(userId, app, picked);
            if (!needsConnect) return yield* noSuchApp(app);
            return yield* new AppNotOffered({
              message: 'Update Connect to add this App.',
            });
          }).pipe(Effect.provideContext(table)),

        releasedAt: (build) => readReleasedAt(bucket, build),

        download: (sha256) => ({
          url: new URL(`/releases/${fileKey(sha256)}`, site).href,
          sha256,
        }),

        file: (key) =>
          Effect.gen(function* () {
            if (!isPublic(key)) return null;
            const object = yield* Effect.orDie(
              Effect.tryPromise(() => bucket.get(key)),
            );
            return (
              object && {
                body: object.body,
                contentType: contentType(key),
                uploaded: object.uploaded,
                changes: !isNamedByContent(key),
              }
            );
          }),
      }),
    ),
  );
};
