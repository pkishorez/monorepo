import { Effect, Layer, Result } from 'effect';
import { Disk } from '../../disk/contract/index.ts';
import { EdgeFailed, Programs } from '../../programs/contract/index.ts';
import { type ClipInput, Media } from '../contract/index.ts';
import {
  BASE,
  type Encoder,
  encoder,
  encoderArgs,
  probe,
  progressTime,
  silenceReader,
} from './ffmpeg.ts';
import { render, tailOf } from './render.ts';

const CLIP_BITRATE = 2e6;

const dirOf = (path: string) =>
  path.slice(0, Math.max(0, path.lastIndexOf('/')));

const clipArgs = (
  original: string,
  ranges: ClipInput['ranges'],
  picture: Encoder,
  out: string,
): ReadonlyArray<string> => {
  const inputs = ranges.flatMap((range) => [
    '-ss',
    range.start.toFixed(3),
    '-t',
    (range.end - range.start).toFixed(3),
    '-i',
    original,
  ]);
  const each = ranges.map(
    (_, i) =>
      `[${i}:v:0]scale=-2:'trunc(min(720,ih)/2)*2',setsar=1,format=yuv420p[v${i}];[${i}:a:0]aresample=async=1[a${i}]`,
  );
  const joined = ranges.map((_, i) => `[v${i}][a${i}]`).join('');
  return [
    '-hide_banner',
    '-nostdin',
    '-y',
    '-loglevel',
    'error',
    ...inputs,
    '-filter_complex',
    `${each.join(';')};${joined}concat=n=${ranges.length}:v=1:a=1[v][a]`,
    '-map',
    '[v]',
    '-map',
    '[a]',
    ...encoderArgs(picture, CLIP_BITRATE),
    '-c:a',
    'aac',
    '-b:a',
    '128k',
    '-ac',
    '2',
    '-movflags',
    '+faststart',
    '-f',
    'mp4',
    out,
  ];
};

export const realMedia = Layer.effect(
  Media,
  Effect.gen(function* () {
    const disk = yield* Disk;
    const programs = yield* Programs;
    const { has, lines } = programs;
    const probeAt = (file: string) =>
      probe(disk.at(file)).pipe(Effect.provideService(Programs, programs));
    return Media.of({
      ready: (program) =>
        Effect.flatMap(has(program, ['-version']), (found) =>
          found ? Effect.void : Effect.fail(Media.missing(program)),
        ),
      probe: probeAt,
      audio: ({ original, out, progress }) =>
        Effect.gen(function* () {
          const source = yield* probeAt(original);
          yield* disk.folder(dirOf(out));
          const silences = silenceReader();
          const ran = yield* lines(
            'ffmpeg',
            [
              ...BASE,
              '-progress',
              'pipe:1',
              '-i',
              disk.at(original),
              '-map',
              '0:a:0',
              '-af',
              'silencedetect=noise=-35dB:d=0.25',
              '-ac',
              '1',
              '-ar',
              String(Media.AUDIO_RATE),
              '-f',
              's16le',
              disk.at(`${out}.part`),
            ],
            (line, from) => {
              if (from === 'err') return Effect.sync(() => silences.line(line));
              const time = progressTime(line);
              return time === null || source.duration <= 0
                ? Effect.void
                : progress(time / source.duration);
            },
          );
          if (ran.code !== 0)
            return yield* new EdgeFailed({
              message: `ffmpeg could not take the sound out of the video:\n${tailOf(ran)}`,
            });
          yield* disk.move(`${out}.part`, out);
          return silences.done(source.duration);
        }),
      render: (input) =>
        Effect.flatMap(probeAt(input.original), (source) =>
          render(input, source),
        ).pipe(
          Effect.provideService(Disk, disk),
          Effect.provideService(Programs, programs),
        ),
      clip: ({ original, ranges, out }) =>
        Effect.gen(function* () {
          const part = `${out}.part`;
          yield* disk.folder(dirOf(out));
          const make = (picture: Encoder) =>
            lines(
              'ffmpeg',
              clipArgs(disk.at(original), ranges, picture, disk.at(part)),
            ).pipe(
              Effect.map((ended) =>
                ended.code === 0 ? Result.succeed(ended) : Result.fail(ended),
              ),
            );
          const first = yield* encoder.pipe(
            Effect.provideService(Programs, programs),
          );
          let made = yield* make(first);
          if (Result.isFailure(made) && first === 'videotoolbox')
            made = yield* make('x264');
          if (Result.isFailure(made)) {
            yield* disk.remove(part);
            return yield* new EdgeFailed({
              message: `ffmpeg could not make the clip: ${made.failure.tail.at(-1) ?? `it exited with ${made.failure.code}`}`,
            });
          }
          yield* disk.move(part, out);
        }),
    });
  }),
);
