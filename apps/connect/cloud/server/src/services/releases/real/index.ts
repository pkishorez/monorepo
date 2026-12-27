import { Effect, Layer } from 'effect';
import {
  contentType,
  fileKey,
  isNamedByContent,
  isPublic,
  readLatest,
  readRelease,
  withFilesFrom,
} from '@kestack/connect-releases';
import type { Bucket } from '@kestack/connect-releases';
import { because, connectTable } from '../../../db/index.ts';
import type { ConnectTable } from '../../../db/index.ts';
import { Releases } from '../contract/index.ts';

const { users } = connectTable.entities;

const saveRelease = (
  userId: string,
  changed: (saved: string | null) => string,
) =>
  users
    .getAndUpdate({ userId }, ({ release }) => ({ release: changed(release) }))
    .pipe(
      Effect.catchIf(because('NoItemToUpdate'), () =>
        users.insert({ userId, release: changed(null) }),
      ),
      Effect.retry({ times: 1, while: because('ItemAlreadyExists') }),
      Effect.map(({ value }) => changed(value.release)),
      Effect.orDie,
    );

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

  const saved = (userId: string) =>
    Effect.orDie(users.get({ userId })).pipe(
      Effect.map((user) => user?.value.release ?? null),
    );

  const joined = (userId: string) =>
    Effect.gen(function* () {
      const already = yield* saved(userId);
      if (already !== null) return already;
      const joining = yield* first;
      return yield* saveRelease(userId, (now) => now ?? joining);
    });

  return Layer.effect(Releases)(
    Effect.map(
      Effect.context<ConnectTable>(),
      (table): Releases['Service'] => ({
        join: (userId) =>
          Effect.provideContext(Effect.flatMap(joined(userId), known), table),

        current: (userId) =>
          Effect.flatMap(saved(userId), (hash) =>
            hash === null ? Effect.succeed(null) : known(hash),
          ).pipe(Effect.provideContext(table)),

        newer: (userId) =>
          Effect.gen(function* () {
            const now = yield* saved(userId);
            if (now === null) return null;
            const newest = yield* latest;
            return now === newest ? null : yield* known(newest);
          }).pipe(Effect.provideContext(table)),

        update: (userId) =>
          Effect.gen(function* () {
            const newest = yield* latest;
            yield* saveRelease(userId, () => newest);
          }).pipe(Effect.provideContext(table)),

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
                changes: !isNamedByContent(key),
              }
            );
          }),
      }),
    ),
  );
};
