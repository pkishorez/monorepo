import { DateTime, Duration, Effect, Layer, Schema, Stream } from 'effect';
import { SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Folder } from '../../folder/contract/index.ts';
import { Network } from '../../network/fake/index.ts';
import { DownloadFailed, Downloads } from '../contract/index.ts';
import type { Wanted } from '../contract/index.ts';
import {
  checked,
  fileNameOf,
  folderNameOf,
  UNPACKED,
} from '../shared/index.ts';

const SIZE = 1024;

const State = Schema.Struct({
  kept: Schema.Array(
    Schema.Struct({
      name: Schema.String,
      url: Schema.String,
      sha256: Schema.String,
      downloadedAt: Schema.DateTimeUtcFromString,
      lastUsedAt: Schema.DateTimeUtcFromString,
    }),
  ),
  arriving: Schema.Literals(['at-once', 'never', 'damaged']),
});

type Arriving = (typeof State.Type)['arriving'];

const arrive = (arriving: Arriving, description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, arriving })),
  );

export const downloads = Fake.make({
  name: 'downloads',
  state: State,
  initial: { kept: [], arriving: 'at-once' },
  controls: {
    HoldDownloads: arrive(
      'never',
      'Keeps every new download going, until another control.',
    ),
    DamageDownloads: arrive(
      'damaged',
      'Gives every new download the wrong content.',
    ),
    LetDownloadsArrive: arrive(
      'at-once',
      'Finishes the downloads that are held, and every new one, at once.',
    ),
  },
  layer: (state) =>
    Layer.effect(Downloads)(
      Effect.gen(function* () {
        const folder = yield* Folder;
        const { online } = yield* Network;

        const pathOf = (wanted: Wanted, inside: string) =>
          Effect.orDie(
            folder.path(`downloads/${folderNameOf(wanted)}/${inside}`),
          );

        const needsInternet = ({ name, url }: Wanted) =>
          Effect.flatMap(online, (isOnline) =>
            isOnline
              ? Effect.void
              : Effect.fail(
                  new DownloadFailed({
                    name,
                    reason: 'not-downloaded',
                    message: `Could not download ${name} from ${url}: there is no internet`,
                  }),
                ),
          );

        const arrived = (wanted: Wanted) =>
          Effect.gen(function* () {
            yield* needsInternet(wanted);
            const { arriving } = yield* SubscriptionRef.changes(state).pipe(
              Stream.filter((now) => now.arriving !== 'never'),
              Stream.runHead,
              Effect.flatMap(Effect.fromOption),
              Effect.orDie,
            );
            yield* needsInternet(wanted);
            if (arriving === 'damaged')
              return yield* new DownloadFailed({
                name: wanted.name,
                reason: 'wrong-sha256',
                message: `${wanted.url} is not the file expected`,
              });
            return wanted;
          });

        const got = (given: Wanted) =>
          Effect.gen(function* () {
            const wanted = yield* checked(given);
            const { kept } = yield* SubscriptionRef.get(state);
            const found = kept.find(({ sha256 }) => sha256 === wanted.sha256);
            const { name, url, sha256 } = found ?? (yield* arrived(wanted));
            const lastUsedAt = yield* DateTime.now;
            yield* SubscriptionRef.update(state, (now) => ({
              ...now,
              kept: [
                ...now.kept.filter((one) => one.sha256 !== sha256),
                {
                  name,
                  url,
                  sha256,
                  downloadedAt: found?.downloadedAt ?? lastUsedAt,
                  lastUsedAt,
                },
              ],
            }));
            return { name, url, sha256 };
          });

        const list = Effect.flatMap(SubscriptionRef.get(state), ({ kept }) =>
          Effect.forEach(kept, (one) =>
            Effect.map(pathOf(one, fileNameOf(one)), (path) => ({
              ...one,
              path,
              size: SIZE,
            })),
          ),
        );

        return {
          getAt: (given, at) =>
            Effect.gen(function* () {
              const wanted = yield* checked(given);
              const path = yield* Effect.orDie(folder.path(at));
              const folderOf = at.split('/').slice(0, -1).join('/');
              yield* arrived(wanted);
              if (folderOf !== '')
                yield* Effect.orDie(folder.directory(folderOf));
              return path;
            }),
          get: (wanted) =>
            Effect.flatMap(got(wanted), (one) => pathOf(one, fileNameOf(one))),
          getUnpacked: (wanted) =>
            Effect.flatMap(got(wanted), (one) => pathOf(one, UNPACKED)),
          list,
          cleanUp: ({ unusedFor }) =>
            Effect.gen(function* () {
              const before = DateTime.subtractDuration(
                yield* DateTime.now,
                Duration.fromInputUnsafe(unusedFor),
              );
              const unused = (yield* list).filter(({ lastUsedAt }) =>
                DateTime.isLessThan(lastUsedAt, before),
              );
              yield* SubscriptionRef.update(state, (now) => ({
                ...now,
                kept: now.kept.filter(
                  ({ sha256 }) => !unused.some((one) => one.sha256 === sha256),
                ),
              }));
              return unused;
            }),
          sha256: (path) =>
            Effect.flatMap(list, (all) => {
              const found = all.find((one) => one.path === path);
              return found === undefined
                ? Effect.fail(
                    new DownloadFailed({
                      name: path,
                      reason: 'disk',
                      message: `Could not read ${path}: it is not a fake download`,
                    }),
                  )
                : Effect.succeed(found.sha256);
            }),
        };
      }),
    ),
});
