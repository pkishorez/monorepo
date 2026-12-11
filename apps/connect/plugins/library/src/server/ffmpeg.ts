import { spawn } from 'node:child_process';
import { mkdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { Effect, Layer, Result } from 'effect';
import { Plugin } from '@kestack/connect-plugin/server';
import { batches, crossfader, frames, type Plan } from './edit/index.ts';
import { capture, type Ended, lines, pipe } from './process.ts';
import { type Probe, SOUND_RATE, WorkFailed, Workshop } from './services.ts';

const failed = (why: string) => new WorkFailed({ why });

const attempt = <A>(why: string, run: () => Promise<A>) =>
  Effect.tryPromise({
    try: run,
    catch: (cause) =>
      failed(
        `${why}: ${cause instanceof Error ? cause.message : String(cause)}`,
      ),
  });

const record = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : {};

const number = (value: unknown): number | null => {
  const n = typeof value === 'string' ? Number(value) : value;
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
};

const rate = (value: unknown): number | null => {
  if (typeof value !== 'string') return null;
  const [top, bottom] = value.split('/').map(Number);
  if (top === undefined || !Number.isFinite(top) || top <= 0) return null;
  const n = bottom === undefined ? top : top / bottom;
  return Number.isFinite(n) && n > 0 ? n : null;
};

export const readProbe = (json: unknown): Probe => {
  const all = record(json);
  const streams = Array.isArray(all['streams'])
    ? all['streams'].map(record)
    : [];
  const format = record(all['format']);
  const video = streams.find((s) => s['codec_type'] === 'video') ?? {};
  const heard = streams.find((s) => s['codec_type'] === 'audio');
  const audio = heard ?? {};
  const start = number(format['start_time']) ?? 0;
  return {
    duration: number(format['duration']) ?? number(video['duration']) ?? 0,
    fps: rate(video['avg_frame_rate']) ?? rate(video['r_frame_rate']) ?? 30,
    videoStart: (number(video['start_time']) ?? start) - start,
    audioStart: (number(audio['start_time']) ?? start) - start,
    bitrate: number(video['bit_rate']),
    sampleRate: number(audio['sample_rate']) ?? 48_000,
    channels: Math.min(2, number(audio['channels']) ?? 2),
    hasSound: heard !== undefined,
    videoDuration: number(video['duration']),
    audioDuration: number(audio['duration']),
  };
};

export const progressTime = (line: string): number | null => {
  const micro = /^out_time_(?:us|ms)=(\d+)$/.exec(line.trim())?.[1];
  if (micro !== undefined) return Number(micro) / 1e6;
  return null;
};

type Encoder = 'videotoolbox' | 'x264';

const target = (bitrate: number | null) =>
  Math.round(Math.min(16e6, Math.max(1.5e6, (bitrate ?? 4e6) * 1.25)));

export const encoderArgs = (
  encoder: Encoder,
  bitrate: number | null,
): ReadonlyArray<string> =>
  encoder === 'videotoolbox'
    ? [
        '-c:v',
        'h264_videotoolbox',
        '-b:v',
        String(target(bitrate)),
        '-profile:v',
        'high',
        '-pix_fmt',
        'yuv420p',
      ]
    : [
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        '21',
        '-pix_fmt',
        'yuv420p',
      ];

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
  return `fps=${fps},select='${terms.join('+')}',setpts=N/FRAME_RATE/TB`;
};

const BASE = ['-hide_banner', '-nostdin', '-y', '-nostats'] as const;

const tail = (ended: Ended) => ended.tail.slice(-3).join(' ');

const probed = (file: string) =>
  Effect.gen(function* () {
    const ran = yield* capture('ffprobe', [
      '-v',
      'error',
      '-show_streams',
      '-show_format',
      '-of',
      'json',
      file,
    ]);
    if (ran.code !== 0)
      return yield* failed(`ffprobe could not read the video: ${tail(ran)}`);
    const json = yield* Effect.try({
      try: () => JSON.parse(ran.out) as unknown,
      catch: () => failed('ffprobe told nothing about the video'),
    });
    return readProbe(json);
  });

const soundOf = (
  file: string,
  duration: number,
  progress: (fraction: number) => Effect.Effect<void>,
) =>
  Effect.gen(function* () {
    let reached = 0;
    const reporting = Effect.forever(
      Effect.andThen(
        Effect.sleep('250 millis'),
        Effect.suspend(() => progress(reached)),
      ),
    );
    const chunks: Array<Buffer> = [];
    const errors: Array<string> = [];
    const extracting = Effect.callback<number, WorkFailed>((resume) => {
      const child = spawn(
        'ffmpeg',
        [
          ...BASE,
          '-loglevel',
          'error',
          '-progress',
          'pipe:2',
          '-i',
          file,
          '-map',
          '0:a:0',
          '-ac',
          '1',
          '-ar',
          String(SOUND_RATE),
          '-f',
          's16le',
          'pipe:1',
        ],
        { stdio: ['ignore', 'pipe', 'pipe'] },
      );
      child.stdout.on('data', (chunk: Buffer) => chunks.push(chunk));
      let rest = '';
      child.stderr.on('data', (chunk: Buffer) => {
        const parts = (rest + chunk.toString('utf8')).split(/\r?\n/);
        rest = parts.pop() ?? '';
        for (const line of parts) {
          const time = progressTime(line);
          if (time !== null && duration > 0)
            reached = Math.min(1, time / duration);
          else if (!line.includes('=') && line.trim() !== '') errors.push(line);
        }
      });
      child.on('error', (error) =>
        resume(Effect.fail(failed(`ffmpeg could not start: ${error.message}`))),
      );
      child.on('close', (exit) => resume(Effect.succeed(exit ?? 1)));
      return Effect.sync(() => {
        if (child.exitCode === null && child.signalCode === null)
          child.kill('SIGKILL');
      });
    });
    const code = yield* Effect.raceFirst(extracting, reporting);
    if (code !== 0)
      return yield* failed(
        `ffmpeg could not take the sound out of the video: ${errors.slice(-2).join(' ')}`,
      );
    const bytes = Buffer.concat(chunks);
    chunks.length = 0;
    return new Int16Array(
      bytes.buffer,
      bytes.byteOffset,
      Math.floor(bytes.byteLength / 2),
    );
  });

const encoderHere = Effect.map(
  Effect.orElseSucceed(
    capture('ffmpeg', ['-hide_banner', '-encoders']),
    () => ({ out: '', code: 1, tail: [] }),
  ),
  (ran): Encoder =>
    /\sh264_videotoolbox\s/.test(ran.out) ? 'videotoolbox' : 'x264',
);

const marginOf = (fps: number) => Math.round(fps) / fps;

const picture = (
  input: {
    readonly file: string;
    readonly folder: string;
    readonly made: Plan;
    readonly probe: Probe;
  },
  encoder: Encoder,
  report: (fraction: number) => Effect.Effect<void>,
) =>
  Effect.gen(function* () {
    const { made } = input;
    const kept = frames(made.kept, made.fps, made.origin);
    const total = kept.reduce((sum, [a, b]) => sum + b - a, 0);
    const parts: Array<string> = [];
    let done = 0;
    for (const [index, group] of batches(kept, 80).entries()) {
      const out = join(
        input.folder,
        `${String(index + 1).padStart(4, '0')}-${encoder}.mp4`,
      );
      const first = group[0]!;
      const last = group.at(-1)!;
      const from = Math.max(
        0,
        made.origin + first[0] / made.fps - marginOf(made.fps),
      );
      const to = made.origin + last[1] / made.fps + marginOf(made.fps);
      const script = `${out}.filter`;
      yield* attempt('The cut list could not be written', () =>
        writeFile(script, selectFilter(group, made.fps, made.origin, from)),
      );
      const size = group.reduce((sum, [a, b]) => sum + b - a, 0);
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
          input.file,
          '-map',
          '0:v:0',
          '-an',
          '-sn',
          '-dn',
          '-/filter:v',
          script,
          ...encoderArgs(encoder, input.probe.bitrate),
          '-fps_mode',
          'passthrough',
          '-f',
          'mp4',
          out,
        ],
        (line, stream) => {
          const time = stream === 'out' ? progressTime(line) : null;
          return time === null
            ? Effect.void
            : report((done + Math.min(size, time * made.fps)) / total);
        },
      );
      if (ended.code !== 0) return Result.fail(ended);
      parts.push(out);
      done += size;
    }
    return Result.succeed(parts);
  });

const sound = (input: {
  readonly file: string;
  readonly folder: string;
  readonly made: Plan;
  readonly probe: Probe;
}) =>
  Effect.gen(function* () {
    const { sampleRate, channels, audioStart } = input.probe;
    const kept = input.made.kept.map(
      (range) =>
        [
          Math.max(0, Math.round((range.start - audioStart) * sampleRate)),
          Math.max(0, Math.round((range.end - audioStart) * sampleRate)),
        ] as const,
    );
    const fader = crossfader(
      kept,
      channels,
      Math.round(input.made.fade * sampleRate),
    );
    const out = join(input.folder, 'sound.m4a');
    const frame = 4 * channels;
    let rest: Buffer = Buffer.alloc(0);
    const bytesOf = (floats: Float32Array) =>
      Buffer.from(floats.buffer, floats.byteOffset, floats.byteLength);
    const change = (chunk: Buffer) => {
      const all = rest.length === 0 ? chunk : Buffer.concat([rest, chunk]);
      const whole = all.length - (all.length % frame);
      rest = Buffer.from(all.subarray(whole));
      const floats = new Float32Array(
        all.buffer.slice(all.byteOffset, all.byteOffset + whole),
      );
      return bytesOf(fader.push(floats));
    };
    const raw = [
      '-f',
      'f32le',
      '-ar',
      String(sampleRate),
      '-ac',
      String(channels),
    ];
    const ended = yield* pipe(
      [
        'ffmpeg',
        [
          ...BASE,
          '-loglevel',
          'error',
          '-i',
          input.file,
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
          out,
        ],
      ],
      change,
      () => bytesOf(fader.end()),
    );
    if (ended.from.code !== 0)
      return yield* failed(
        `ffmpeg could not read the sound: ${tail(ended.from)}`,
      );
    if (ended.to.code !== 0)
      return yield* failed(
        `ffmpeg could not write the sound: ${tail(ended.to)}`,
      );
    return out;
  });

const LENGTH_SLACK = 0.5;

export const offLength = (short: Probe, length: number): number | null =>
  [short.duration, short.videoDuration, short.audioDuration].find(
    (each) => each !== null && Math.abs(each - length) > LENGTH_SLACK,
  ) ?? null;

const rendered = (
  job: {
    readonly file: string;
    readonly out: string;
    readonly plan: Plan;
    readonly probe: Probe;
  },
  progress: (fraction: number) => Effect.Effect<void>,
) =>
  Effect.gen(function* () {
    const folder = `${job.out}.work`;
    yield* attempt('The work folder could not be made', async () => {
      await rm(folder, { recursive: true, force: true });
      await mkdir(folder, { recursive: true });
    });
    yield* Effect.addFinalizer(() =>
      Effect.promise(() => rm(folder, { recursive: true, force: true })),
    );
    const input = { file: job.file, folder, made: job.plan, probe: job.probe };
    const first = yield* encoderHere;
    let parts = yield* picture(input, first, (fraction) =>
      progress(fraction * 0.85),
    );
    if (Result.isFailure(parts) && first === 'videotoolbox')
      parts = yield* picture(input, 'x264', (fraction) =>
        progress(fraction * 0.85),
      );
    if (Result.isFailure(parts))
      return yield* failed(
        `ffmpeg could not cut the picture: ${tail(parts.failure)}`,
      );
    yield* progress(0.86);
    const audio = yield* sound(input);
    yield* progress(0.95);
    const list = join(folder, 'parts.txt');
    yield* attempt('The part list could not be written', () =>
      writeFile(
        list,
        parts.success
          .map((part) => `file '${part.replace(/'/g, "'\\''")}'\n`)
          .join(''),
      ),
    );
    const part = join(folder, 'joined.mp4');
    const joined = yield* lines('ffmpeg', [
      ...BASE,
      '-loglevel',
      'error',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      list,
      '-i',
      audio,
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
      part,
    ]);
    if (joined.code !== 0)
      return yield* failed(
        `ffmpeg could not join the trimmed video: ${tail(joined)}`,
      );
    const short = yield* probed(part);
    const off = offLength(short, job.plan.length);
    if (off !== null)
      return yield* failed(
        `The trimmed video came out ${off.toFixed(1)} s long, but the cut says ${job.plan.length.toFixed(1)} s.`,
      );
    yield* attempt('The trimmed video could not be kept', () =>
      rename(part, job.out),
    );
    const size = (yield* attempt('The trimmed video is not there', () =>
      stat(job.out),
    )).size;
    yield* progress(1);
    return { size, probe: short };
  }).pipe(Effect.scoped);

export const ffmpeg = Layer.effect(
  Workshop,
  Effect.gen(function* () {
    const files = yield* Plugin.files;
    const onDisk = (path: string) =>
      files.onDisk === undefined
        ? Effect.fail(
            failed('This Computer keeps no Files on disk, so it cannot trim.'),
          )
        : Effect.mapError(files.onDisk(path), ({ why }) => failed(why));
    return {
      probe: (file) => Effect.flatMap(onDisk(file), probed),
      sound: (file, progress) =>
        Effect.gen(function* () {
          const path = yield* onDisk(file);
          const probe = yield* probed(path);
          return yield* soundOf(path, probe.duration, progress);
        }),
      render: (job, progress) =>
        Effect.gen(function* () {
          const file = yield* onDisk(job.file);
          const out = yield* onDisk(job.out);
          yield* attempt('The folder could not be made', () =>
            mkdir(dirname(out), { recursive: true }),
          );
          return yield* rendered({ ...job, file, out }, progress);
        }),
    };
  }),
);
