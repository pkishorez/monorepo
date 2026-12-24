import { Effect, Layer } from 'effect';
import { changesAfter } from '@kestack/connect-sdk/server';
import type { ChangeFeed } from '@kestack/connect-sdk/server';
import { libraryTable } from '../../../db/index.ts';
import { EVERY_VIDEO } from '../../../rpc/library/contract/index.ts';
import type { Video, VideoRow } from '../../../rpc/library/contract/index.ts';
import { Files } from '../../files/contract/index.ts';
import { Shelf, ShelfFailed } from '../contract/index.ts';

const { videos } = libraryTable.entities;

const because = (error: { readonly _tag: string; readonly message?: string }) =>
  new ShelfFailed({
    why: `The Library could not be read or written (${error.message || error._tag})`,
  });

const withoutList = ({ list: _list, ...row }: Video): VideoRow => row;

const missing = new ShelfFailed({ why: 'This video is not in the Library' });

export const shelfLayer = Layer.effect(Shelf)(
  Effect.gen(function* () {
    const files = yield* Files;
    const context =
      yield* Effect.context<Effect.Services<ReturnType<typeof videos.get>>>();
    const feed: ChangeFeed<Video, ShelfFailed, never> = {
      page: (after) =>
        videos
          .query('byUpdate', {
            pk: { list: EVERY_VIDEO },
            '>': after === null ? null : { _u: after },
          })
          .pipe(Effect.mapError(because), Effect.provideContext(context)),
      notices: videos.subscribe({ list: EVERY_VIDEO }),
    };
    const change = (row: VideoRow) => {
      const { videoId, ...changes } = row;
      return videos.getAndUpdate({ list: EVERY_VIDEO, videoId }, changes);
    };
    const keep = (row: VideoRow, write: 'Insert' | 'Update') =>
      (write === 'Insert'
        ? videos.insert({ ...row, list: EVERY_VIDEO })
        : change(row)
      ).pipe(
        Effect.asVoid,
        Effect.mapError(because),
        Effect.provideContext(context),
      );
    return {
      feed,
      videos: Effect.map(changesAfter(feed, null), (all) =>
        all
          .filter(({ meta }) => !meta._d)
          .map(({ value }) => withoutList(value)),
      ),
      get: (videoId) =>
        videos.get({ list: EVERY_VIDEO, videoId }).pipe(
          Effect.mapError(because),
          Effect.flatMap((found) =>
            found === null ? Effect.fail(missing) : Effect.succeed(found),
          ),
          Effect.provideContext(context),
        ),
      keep,
      remove: (videoId) =>
        Effect.gen(function* () {
          yield* files
            .removeVideo(videoId)
            .pipe(Effect.mapError(({ why }) => new ShelfFailed({ why })));
          yield* videos
            .delete({ list: EVERY_VIDEO, videoId })
            .pipe(Effect.mapError(because), Effect.provideContext(context));
        }),
    };
  }),
);
