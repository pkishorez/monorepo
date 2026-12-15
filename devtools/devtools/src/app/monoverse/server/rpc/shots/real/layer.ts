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

const AT_ONCE = 3;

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

const eventOf = (at: ShotAt, happened: Happened): ShotEvent =>
  happened._tag === 'Taken'
    ? {
        _tag: 'Taken',
        story: happened.story,
        size: happened.size,
        run: happened.run,
        picture: shotUrl(at, happened.size, happened.story, happened.takenAt),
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
            atOnce: AT_ONCE,
            scale: undefined,
          })
          .pipe(
            Stream.map((happened) => eventOf(at, happened)),
            Stream.mapError(({ message }) => refused(message)),
          );
      }),
    ),
});
