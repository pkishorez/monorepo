import { Effect, Layer } from 'effect';
import { Disk } from '../../disk/contract/index.ts';
import { EdgeFailed, Programs } from '../../programs/contract/index.ts';
import { YouTube } from '../contract/index.ts';
import {
  downloadArgs,
  downloadProgress,
  infoArgs,
  ORIGINAL,
  readInfo,
  youtubeFailure,
} from './parse.ts';

export const realYouTube = Layer.effect(
  YouTube,
  Effect.gen(function* () {
    const disk = yield* Disk;
    const { capture, lines } = yield* Programs;
    return YouTube.of({
      info: (url) =>
        Effect.gen(function* () {
          const ran = yield* capture('yt-dlp', infoArgs(url));
          if (ran.code !== 0)
            return yield* new EdgeFailed({
              message: youtubeFailure("read the video's details", ran.tail),
            });
          const json = yield* Effect.try({
            try: () => JSON.parse(ran.out) as unknown,
            catch: () =>
              new EdgeFailed({
                message: youtubeFailure("read the video's details", [
                  'ERROR: it printed no JSON',
                ]),
              }),
          });
          return readInfo(json);
        }),
      download: ({ url, format, parts, folder, progress }) =>
        Effect.gen(function* () {
          yield* disk.folder(folder);
          const follow = downloadProgress(parts);
          const ran = yield* lines(
            'yt-dlp',
            downloadArgs(url, disk.at(folder), format),
            (text) => {
              const step = follow(text);
              return step.progress === null
                ? Effect.void
                : progress(step.progress, step.started);
            },
          );
          if (ran.code !== 0)
            return yield* new EdgeFailed({
              message: youtubeFailure('download the video', ran.tail),
            });
          const file = `${folder}/${ORIGINAL}.mp4`;
          if (!(yield* disk.exists(file)))
            return yield* new EdgeFailed({
              message: `yt-dlp finished, but ${file} is not there. ${ran.tail.slice(-2).join(' ')}`,
            });
          return file;
        }),
      thumbnail: (url, out) =>
        Effect.gen(function* () {
          const response = yield* Effect.tryPromise({
            try: (signal) => fetch(url, { signal }),
            catch: EdgeFailed.failedWith(`Could not reach ${url}`),
          });
          if (!response.ok)
            return yield* new EdgeFailed({
              message: `${url} answered ${response.status}`,
            });
          const bytes = yield* Effect.tryPromise({
            try: () => response.arrayBuffer(),
            catch: EdgeFailed.failedWith(`Could not read ${url}`),
          });
          yield* disk.write(out, new Uint8Array(bytes));
        }),
    });
  }),
);
