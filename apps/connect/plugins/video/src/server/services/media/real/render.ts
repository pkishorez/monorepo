import { createHash } from 'node:crypto';
import { Effect, Result } from 'effect';
import { Disk } from '../../disk/contract/index.ts';
import {
  EdgeFailed,
  type Ended,
  Programs,
} from '../../programs/contract/index.ts';
import type { Probe, RenderInput } from '../contract/index.ts';
import {
  BASE,
  batches,
  type Encoder,
  encoder,
  encoderArgs,
  frames,
  progressTime,
  sampleCutter,
  selectFilter,
} from './ffmpeg.ts';

const BATCH = 80;

const MARGIN = 1;

const hash = (value: unknown) =>
  createHash('sha1').update(JSON.stringify(value)).digest('hex').slice(0, 12);

export const tailOf = (ended: Ended) => ended.tail.slice(-3).join('\n');

type Frames = ReadonlyArray<readonly [number, number]>;

const renderBatch = (
  input: RenderInput,
  original: Probe,
  batch: {
    readonly kept: Frames;
    readonly picture: Encoder;
    readonly file: string;
    readonly report: (frames: number) => Effect.Effect<void>;
  },
) =>
  Effect.gen(function* () {
    const disk = yield* Disk;
    const { lines } = yield* Programs;
    const { fps, origin } = input;
    const first = batch.kept[0]!;
    const last = batch.kept[batch.kept.length - 1]!;
    const from = Math.max(0, origin + first[0] / fps - MARGIN);
    const to = origin + last[1] / fps + MARGIN;
    const script = `${batch.file}.filter`;
    yield* disk.write(script, selectFilter(batch.kept, fps, origin, from));
    const ended = yield* lines(
      'ffmpeg',
      [
        ...BASE,
        '-progress',
        'pipe:1',
        '-ss',
        from.toFixed(6),
        '-t',
        (to - from).toFixed(6),
        '-i',
        disk.at(input.original),
        '-map',
        '0:v:0',
        '-an',
        '-sn',
        '-dn',
        '-/filter:v',
        disk.at(script),
        ...encoderArgs(batch.picture, original.bitrate),
        '-fps_mode',
        'passthrough',
        '-f',
        'mp4',
        disk.at(`${batch.file}.part`),
      ],
      (line, stream) => {
        const time = stream === 'out' ? progressTime(line) : null;
        return time === null ? Effect.void : batch.report(time * fps);
      },
    );
    if (ended.code !== 0) return ended;
    yield* disk.move(`${batch.file}.part`, batch.file);
    return ended;
  });

const renderPicture = (input: RenderInput, original: Probe) =>
  Effect.gen(function* () {
    const disk = yield* Disk;
    const kept = frames(input.kept, input.fps, input.origin);
    const total = kept.reduce((sum, [a, b]) => sum + b - a, 0);
    const groups = batches(kept, BATCH);
    const tryWith = (picture: Encoder) =>
      Effect.gen(function* () {
        const parts: Array<string> = [];
        let done = 0;
        for (const [index, group] of groups.entries()) {
          const file = `${input.folder}/${String(index + 1).padStart(4, '0')}-${hash([group, picture, input.fps, input.origin])}.mp4`;
          parts.push(file);
          const size = group.reduce((sum, [a, b]) => sum + b - a, 0);
          if (!(yield* disk.exists(file))) {
            const ended = yield* renderBatch(input, original, {
              kept: group,
              picture,
              file,
              report: (at) =>
                input.progress(
                  (0.98 * (done + Math.min(size, at))) / Math.max(1, total),
                ),
            });
            if (ended.code !== 0) return Result.fail(ended);
          }
          done += size;
        }
        return Result.succeed(parts);
      });
    const first = yield* encoder;
    const tried = yield* tryWith(first);
    if (Result.isSuccess(tried)) return tried.success;
    if (first === 'videotoolbox') {
      yield* input.say('VideoToolbox failed; encoding with libx264 instead');
      const again = yield* tryWith('x264');
      if (Result.isSuccess(again)) return again.success;
      return yield* new EdgeFailed({
        message: `ffmpeg could not encode the picture:\n${tailOf(again.failure)}`,
      });
    }
    return yield* new EdgeFailed({
      message: `ffmpeg could not encode the picture:\n${tailOf(tried.failure)}`,
    });
  });

const renderSound = (input: RenderInput, original: Probe) =>
  Effect.gen(function* () {
    const disk = yield* Disk;
    const { pipe } = yield* Programs;
    const { sampleRate: rate, channels } = original;
    const kept = input.kept.map(
      (range) =>
        [
          Math.round((range.start - original.audioStart) * rate),
          Math.round((range.end - original.audioStart) * rate),
        ] as const,
    );
    const file = `${input.folder}/sound-${hash([kept, rate, channels])}.m4a`;
    if (yield* disk.exists(file)) return file;
    const cutter = sampleCutter(kept, channels);
    const frame = 4 * channels;
    let rest: Buffer = Buffer.alloc(0);
    const change = (chunk: Buffer) => {
      const all = rest.length === 0 ? chunk : Buffer.concat([rest, chunk]);
      const whole = all.length - (all.length % frame);
      rest = Buffer.from(all.subarray(whole));
      const floats = new Float32Array(
        all.buffer.slice(all.byteOffset, all.byteOffset + whole),
      );
      const out = cutter(floats);
      return Buffer.from(out.buffer, out.byteOffset, out.byteLength);
    };
    const raw = ['-f', 'f32le', '-ar', String(rate), '-ac', String(channels)];
    const ended = yield* pipe(
      [
        'ffmpeg',
        [
          ...BASE,
          '-loglevel',
          'error',
          '-i',
          disk.at(input.original),
          '-map',
          '0:a:0',
          ...raw,
          'pipe:1',
        ],
      ],
      [
        'ffmpeg',
        [
          ...BASE,
          '-loglevel',
          'error',
          ...raw,
          '-i',
          'pipe:0',
          '-c:a',
          'aac',
          '-b:a',
          '160k',
          '-f',
          'mp4',
          disk.at(`${file}.part`),
        ],
      ],
      change,
    );
    if (ended.from.code !== 0)
      return yield* new EdgeFailed({
        message: `ffmpeg could not decode the sound:\n${tailOf(ended.from)}`,
      });
    if (ended.to.code !== 0)
      return yield* new EdgeFailed({
        message: `ffmpeg could not encode the sound:\n${tailOf(ended.to)}`,
      });
    yield* disk.move(`${file}.part`, file);
    return file;
  });

export const render = (input: RenderInput, original: Probe) =>
  Effect.gen(function* () {
    const disk = yield* Disk;
    const { lines } = yield* Programs;
    yield* disk.folder(input.folder);
    const [parts, sound] = yield* Effect.all(
      [renderPicture(input, original), renderSound(input, original)],
      { concurrency: 2 },
    );
    const list = `${input.folder}/parts.txt`;
    yield* disk.write(
      list,
      parts
        .map((part) => `file '${disk.at(part).replace(/'/g, "'\\''")}'\n`)
        .join(''),
    );
    const joined = yield* lines('ffmpeg', [
      ...BASE,
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      disk.at(list),
      '-i',
      disk.at(sound),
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
      disk.at(`${input.out}.part`),
    ]);
    if (joined.code !== 0)
      return yield* new EdgeFailed({
        message: `ffmpeg could not join the short video:\n${tailOf(joined)}`,
      });
    yield* disk.move(`${input.out}.part`, input.out);
    yield* input.progress(1);
  });
