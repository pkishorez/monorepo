import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Effect, Layer } from 'effect';
import { youtubeLink } from '../../../../../rpc/library/contract/index.ts';
import { Programs } from '../../../../programs/contract/index.ts';
import { Youtube, YoutubeFailed } from '../contract/index.ts';
import { captionTrack, captionWords } from './captions.ts';
import { describedIn } from './described.ts';
import { progressReader, whyIn } from './said.ts';

const COMMON = [
  '--ignore-config',
  '--no-playlist',
  '--no-warnings',
  '--no-color',
];

const FORMAT = [
  '--format',
  'bv*[height<=1080]+ba/b[height<=1080]/bv*+ba/b',
  '--format-sort',
  'vcodec:h264,ext:mp4:m4a',
  '--merge-output-format',
  'mp4',
  '--remux-video',
  'mp4',
];

const last = (youtubeId: string) => ['--', youtubeLink(youtubeId)];

export const describeArgs = (youtubeId: string, folder: string) => [
  ...COMMON,
  '--dump-single-json',
  '--no-simulate',
  '--skip-download',
  '--write-thumbnail',
  '--convert-thumbnails',
  'jpg',
  '--output',
  `thumbnail:${join(folder, 'picture.%(ext)s')}`,
  ...last(youtubeId),
];

export const downloadArgs = (youtubeId: string, folder: string) => [
  ...COMMON,
  ...FORMAT,
  '--newline',
  '--quiet',
  '--progress',
  '--progress-template',
  'download:progress %(progress.downloaded_bytes)s %(progress.total_bytes,progress.total_bytes_estimate)s',
  '--print',
  'before_dl:parts %(requested_formats.:.format_id)j',
  '--no-simulate',
  '--output',
  join(folder, 'video.%(ext)s'),
  ...last(youtubeId),
];

export const captionArgs = (
  youtubeId: string,
  folder: string,
  track: string,
) => [
  ...COMMON,
  '--skip-download',
  '--write-subs',
  '--write-auto-subs',
  '--sub-langs',
  track,
  '--sub-format',
  'json3',
  '--output',
  join(folder, 'captions.%(ext)s'),
  ...last(youtubeId),
];

const failed = (why: string) => new YoutubeFailed({ why });

const fileIn = (folder: string, isIt: (name: string) => boolean) =>
  Effect.tryPromise({
    try: async () => (await readdir(folder)).find(isIt) ?? null,
    catch: () => failed('The folder of the download could not be read'),
  });

const parsed = (text: string, why: string) =>
  Effect.try({
    try: () => JSON.parse(text) as unknown,
    catch: () => failed(why),
  });

export const youtubeLayer = Layer.effect(Youtube)(
  Effect.gen(function* () {
    const programs = yield* Programs;
    const asked = (
      args: ReadonlyArray<string>,
      line?: (text: string) => Effect.Effect<void>,
    ) =>
      Effect.gen(function* () {
        const { code, errors } = yield* programs.run(
          { command: 'yt-dlp', args },
          line === undefined ? {} : { line },
        );
        if (code !== 0) return yield* failed(whyIn(errors, code));
      });
    const told = (args: ReadonlyArray<string>) =>
      Effect.gen(function* () {
        const said: Array<string> = [];
        yield* asked(args, (line) => Effect.sync(() => void said.push(line)));
        return yield* parsed(
          said.join('\n'),
          'YouTube said nothing about this video',
        );
      });
    return {
      describe: (youtubeId, folder) =>
        Effect.gen(function* () {
          const json = yield* told(describeArgs(youtubeId, folder));
          const described = describedIn(json);
          if ('why' in described) return yield* failed(described.why);
          const picture = yield* fileIn(folder, (name) =>
            name.endsWith('.jpg'),
          );
          return {
            ...described,
            picture: picture === null ? null : join(folder, picture),
          };
        }),
      download: (youtubeId, folder, progress) =>
        Effect.gen(function* () {
          const read = progressReader();
          yield* asked(downloadArgs(youtubeId, folder), (line) => {
            const fraction = read(line);
            return fraction === null ? Effect.void : progress(fraction);
          });
          const video = yield* fileIn(folder, (name) => name === 'video.mp4');
          return video === null
            ? yield* failed('yt-dlp gave no MP4 video')
            : join(folder, video);
        }),
      captions: (youtubeId, folder) =>
        Effect.gen(function* () {
          const track = captionTrack(
            yield* told([...COMMON, '--dump-single-json', ...last(youtubeId)]),
          );
          if (track === null) return [];
          yield* asked(captionArgs(youtubeId, folder, track));
          const name = yield* fileIn(folder, (one) => one.endsWith('.json3'));
          if (name === null) return [];
          const text = yield* Effect.tryPromise({
            try: () => readFile(join(folder, name), 'utf8'),
            catch: () => failed('The captions could not be read'),
          });
          return captionWords(
            yield* parsed(text, 'The captions could not be read'),
          );
        }),
    };
  }),
);
