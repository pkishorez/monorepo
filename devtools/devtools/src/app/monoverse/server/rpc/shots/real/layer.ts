import { isAbsolute, join } from 'node:path';

import { Effect, Stream } from 'effect';

import {
  Shots,
  type Happened,
} from '../../../services/shots/contract/index.js';
import {
  ShotsError,
  ShotsRpc,
  shotUrl,
  sizes,
  type Looked,
  type ShotAt,
  type ShotEvent,
} from '../contract/index.js';
import { shotsFolder } from './folder.js';

const refused = (message: string) => new ShotsError({ message });

const folderOf = (at: ShotAt) =>
  shotsFolder(at).pipe(
    Effect.mapError(() => refused('This branch could not be read.')),
  );

const look = (at: ShotAt) =>
  Effect.gen(function* () {
    const folder = yield* folderOf(at);
    if (folder === null)
      return { onDisk: false, url: null, stories: [] } satisfies Looked;
    const shots = yield* Shots;
    const { url, stories } = yield* shots.saved(folder);
    return {
      onDisk: true,
      url,
      stories: stories.map(({ takenAt, ...story }) => ({
        ...story,
        pictures: {
          mobile:
            takenAt.mobile === null
              ? null
              : shotUrl(at, 'mobile', story.id, takenAt.mobile),
          desktop:
            takenAt.desktop === null
              ? null
              : shotUrl(at, 'desktop', story.id, takenAt.desktop),
        },
      })),
    } satisfies Looked;
  });

const eventOf = (
  happened: Happened,
  pictureOf: (taken: Extract<Happened, { _tag: 'Taken' }>) => string,
): ShotEvent =>
  happened._tag === 'Taken'
    ? {
        _tag: 'Taken',
        story: happened.story,
        size: happened.size,
        run: happened.run,
        picture: pictureOf(happened),
      }
    : happened;

export const ShotsRpcLive = ShotsRpc.toLayer({
  LookAtShots: look,
  TakeShots: ({ url, story, ...at }) =>
    Stream.unwrap(
      Effect.gen(function* () {
        const folder = yield* folderOf(at);
        if (folder === null)
          return yield* refused(
            'Pictures can only be taken of a branch that is checked out.',
          );
        const shots = yield* Shots;
        return shots
          .take({
            url,
            folder,
            sizes,
            story: story ?? undefined,
            atOnce: undefined,
            scale: undefined,
          })
          .pipe(
            Stream.map((happened) =>
              eventOf(happened, ({ size, story, takenAt }) =>
                shotUrl(at, size, story, takenAt),
              ),
            ),
            Stream.mapError(({ message }) => refused(message)),
          );
      }),
    ),
  SaveShots: ({ folder, story, atOnce, scale, ...wanted }) =>
    Stream.unwrap(
      Effect.gen(function* () {
        if (!isAbsolute(folder))
          return yield* refused('The folder must be an absolute path.');
        const shots = yield* Shots;
        return shots
          .take({
            ...wanted,
            folder,
            story: story ?? undefined,
            atOnce: atOnce ?? undefined,
            scale: scale ?? undefined,
          })
          .pipe(
            Stream.map((happened) =>
              eventOf(happened, ({ size, story }) =>
                join(folder, size, `${story}.png`),
              ),
            ),
            Stream.mapError(({ message }) => refused(message)),
          );
      }),
    ),
});
