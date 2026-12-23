import { mkdir, open, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Effect, Layer } from 'effect';
import { Programs } from '../../../../programs/contract/index.ts';
import type { Ended, ToolGone } from '../../../../programs/contract/index.ts';
import { Media, MediaFailed } from '../contract/index.ts';
import type { CutPlan, Probe } from '../contract/index.ts';
import { levelsReader, RATE } from './levels.ts';
import { probeIn } from './probe.ts';
import { batches, crossfader, frames } from './render.ts';

const BASE = ['-hide_banner', '-nostdin', '-y', '-nostats'];
const QUIET = [...BASE, '-loglevel', 'error'];
const MOST_BITRATE = 16e6;
const MOST_SOUND_BITRATE = 160_000;
const PIECES_AT_ONCE = 80;
const LENGTH_SLACK = 0.5;
const PICTURE_SHARE = 0.85;

const failed = (why: string) => new MediaFailed({ why });

const attempt = <A>(why: string, work: () => Promise<A>) =>
  Effect.tryPromise({
    try: work,
    catch: (cause) =>
      failed(
        `${why}: ${cause instanceof Error ? cause.message : String(cause)}`,
      ),
  });

const orFail = ({ code, errors }: Ended, why: string) =>
  code === 0
    ? Effect.void
    : Effect.fail(failed(`${why}: ${errors.slice(-3).join(' ')}`));

export const secondsIn = (line: string): number | null => {
  const micros = /^out_time_us=(\d+)$/.exec(line.trim())?.[1];
  return micros === undefined ? null : Number(micros) / 1e6;
};

export const encoderArgs = (bitrate: number | null): ReadonlyArray<string> => {
  const most = Math.round(Math.min(MOST_BITRATE, bitrate ?? MOST_BITRATE));
  return [
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '23',
    '-maxrate',
    String(most),
    '-bufsize',
    String(most * 2),
    '-pix_fmt',
    'yuv420p',
  ];
};

export const selectFilter = (
  kept: ReadonlyArray<readonly [number, number]>,
  fps: number,
  origin: number,
  from: number,
): string => {
  const at = (frame: number) =>
    (origin + (frame - 0.5) / fps - from).toFixed(6);
  const terms = kept.map(
    ([first, end]) => `between(t,${at(first)},${at(end)})`,
  );
  return `fps=${fps},select='${terms.join('+')}',setpts=N`;
};

export const wrongLength = (short: Probe, length: number): number | null =>
  [short.duration, short.videoDuration, short.audioDuration].find(
    (each) => each !== null && Math.abs(each - length) > LENGTH_SLACK,
  ) ?? null;

interface Cutting {
  readonly file: string;
  readonly probe: Probe;
  readonly plan: CutPlan;
  readonly folder: string;
}

export const mediaLayer = Layer.effect(Media)(
  Effect.gen(function* () {
    const { run, pipe } = yield* Programs;

    const probe = (
      file: string,
    ): Effect.Effect<Probe, MediaFailed | ToolGone> =>
      Effect.gen(function* () {
        const said: Array<string> = [];
        const ended = yield* run(
          {
            command: 'ffprobe',
            args: [
              '-v',
              'error',
              '-show_streams',
              '-show_format',
              '-of',
              'json',
              file,
            ],
          },
          { line: (line) => Effect.sync(() => void said.push(line)) },
        );
        yield* orFail(ended, 'ffprobe could not read the video');
        return yield* Effect.try({
          try: () => probeIn(JSON.parse(said.join('\n'))),
          catch: () => failed('ffprobe said nothing about the video'),
        });
      });

    const picture = (
      { file, folder, plan, probe: { bitrate } }: Cutting,
      progress: (fraction: number) => Effect.Effect<void>,
    ) =>
      Effect.gen(function* () {
        const { fps, origin } = plan;
        const margin = Math.round(fps) / fps;
        const kept = frames(plan.kept, fps, origin);
        const count = (some: typeof kept) =>
          some.reduce((sum, [start, end]) => sum + end - start, 0);
        const total = count(kept);
        const parts: Array<string> = [];
        let done = 0;
        for (const group of batches(kept, PIECES_AT_ONCE)) {
          const out = join(folder, `part-${parts.length + 1}.mp4`);
          const filter = `${out}.filter`;
          const from = Math.max(0, origin + group[0]![0] / fps - margin);
          const to = origin + group.at(-1)![1] / fps + margin;
          yield* attempt('The list of cuts could not be written', () =>
            writeFile(filter, selectFilter(group, fps, origin, from)),
          );
          const before = done;
          const size = count(group);
          const ended = yield* run(
            {
              command: 'ffmpeg',
              args: [
                ...QUIET,
                '-progress',
                'pipe:1',
                '-ss',
                from.toFixed(6),
                '-t',
                (to - from).toFixed(6),
                '-i',
                file,
                '-map',
                '0:v:0',
                '-an',
                '-sn',
                '-dn',
                '-/filter:v',
                filter,
                ...encoderArgs(bitrate),
                '-fps_mode',
                'passthrough',
                '-f',
                'mp4',
                out,
              ],
            },
            {
              line: (line) => {
                const time = secondsIn(line);
                return time === null
                  ? Effect.void
                  : progress((before + Math.min(size, time * fps)) / total);
              },
            },
          );
          yield* orFail(ended, 'ffmpeg could not cut the picture');
          parts.push(out);
          done += size;
        }
        return parts;
      });

    const sound = ({ file, folder, plan, probe }: Cutting) =>
      Effect.gen(function* () {
        const { sampleRate, channels, audioStart, soundBitrate } = probe;
        const sampleAt = (time: number) =>
          Math.max(0, Math.round((time - audioStart) * sampleRate));
        const fader = crossfader(
          plan.kept.map(
            ({ start, end }) => [sampleAt(start), sampleAt(end)] as const,
          ),
          channels,
          Math.round(plan.fade * sampleRate),
        );
        const out = join(folder, 'sound.m4a');
        const frame = 4 * channels;
        let rest: Buffer = Buffer.alloc(0);
        const bytesOf = (floats: Float32Array) =>
          Buffer.from(floats.buffer, floats.byteOffset, floats.byteLength);
        const raw = [
          '-f',
          'f32le',
          '-ar',
          String(sampleRate),
          '-ac',
          String(channels),
        ];
        const ended = yield* pipe(
          {
            command: 'ffmpeg',
            args: [...QUIET, '-i', file, '-map', '0:a:0', ...raw, 'pipe:1'],
          },
          {
            command: 'ffmpeg',
            args: [
              ...QUIET,
              ...raw,
              '-i',
              'pipe:0',
              '-c:a',
              'aac',
              '-b:a',
              String(
                Math.round(
                  Math.min(
                    MOST_SOUND_BITRATE,
                    soundBitrate ?? MOST_SOUND_BITRATE,
                  ),
                ),
              ),
              '-f',
              'mp4',
              out,
            ],
          },
          {
            chunk: (bytes) => {
              const all = Buffer.concat([rest, bytes]);
              const whole = all.length - (all.length % frame);
              rest = Buffer.from(all.subarray(whole));
              return bytesOf(
                fader.push(
                  new Float32Array(
                    all.buffer.slice(all.byteOffset, all.byteOffset + whole),
                  ),
                ),
              );
            },
            end: () => bytesOf(fader.end()),
          },
        );
        yield* orFail(ended.to, 'ffmpeg could not write the sound');
        yield* orFail(ended.from, 'ffmpeg could not read the sound');
        return out;
      });

    return {
      probe,
      sound: ({ file, probe: { duration, audioStart }, out }, progress) =>
        Effect.scoped(
          Effect.gen(function* () {
            const kept =
              out === null
                ? null
                : yield* Effect.acquireRelease(
                    attempt('The sound could not be written', () =>
                      open(out, 'w'),
                    ),
                    (handle) => Effect.promise(() => handle.close()),
                  );
            const { read, levels } = levelsReader(audioStart);
            let bytesRead = 0;
            const ended = yield* run(
              {
                command: 'ffmpeg',
                args: [
                  ...QUIET,
                  '-i',
                  file,
                  '-map',
                  '0:a:0',
                  '-ac',
                  '1',
                  '-ar',
                  String(RATE),
                  '-f',
                  's16le',
                  'pipe:1',
                ],
              },
              {
                chunk: (bytes) =>
                  Effect.gen(function* () {
                    read(bytes);
                    if (kept !== null)
                      yield* Effect.promise(() => kept.writeFile(bytes));
                    bytesRead += bytes.length;
                    yield* progress(
                      Math.min(1, bytesRead / (2 * RATE * duration)),
                    );
                  }),
              },
            );
            yield* orFail(ended, 'ffmpeg could not read the sound');
            return levels();
          }),
        ),
      cut: (cutting, progress) =>
        Effect.gen(function* () {
          const { folder, plan } = cutting;
          yield* attempt('The folder to work in could not be made', () =>
            mkdir(folder, { recursive: true }),
          );
          const parts = yield* picture(cutting, (fraction) =>
            progress(fraction * PICTURE_SHARE),
          );
          const heard = yield* sound(cutting);
          yield* progress(0.95);
          const list = join(folder, 'parts.txt');
          yield* attempt('The list of parts could not be written', () =>
            writeFile(
              list,
              parts.map((_, at) => `file 'part-${at + 1}.mp4'\n`).join(''),
            ),
          );
          const file = join(folder, 'short.mp4');
          yield* Effect.flatMap(
            run({
              command: 'ffmpeg',
              args: [
                ...QUIET,
                '-f',
                'concat',
                '-safe',
                '0',
                '-i',
                list,
                '-i',
                heard,
                '-map',
                '0:v:0',
                '-map',
                '1:a:0',
                '-c',
                'copy',
                '-movflags',
                '+faststart',
                '-f',
                'mp4',
                file,
              ],
            }),
            (ended) => orFail(ended, 'ffmpeg could not join the short video'),
          );
          const short = yield* probe(file);
          const wrong = wrongLength(short, plan.length);
          if (wrong !== null)
            return yield* failed(
              `The short video came out ${wrong.toFixed(1)} s long, but should be ${plan.length.toFixed(1)} s`,
            );
          yield* progress(1);
          return { file, seconds: short.duration };
        }),
    };
  }),
);
