import { Effect } from 'effect';
import type { Range } from '../../../../contract/index.ts';
import { EdgeFailed, Programs } from '../../programs/contract/index.ts';
import type { Probe } from '../contract/index.ts';

export const BASE = ['-hide_banner', '-nostdin', '-y', '-nostats'] as const;

export const probeArgs = (file: string): ReadonlyArray<string> => [
  '-v',
  'error',
  '-show_streams',
  '-show_format',
  '-of',
  'json',
  file,
];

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
  const audio = streams.find((s) => s['codec_type'] === 'audio') ?? {};
  const start = number(format['start_time']) ?? 0;
  return {
    duration: number(format['duration']) ?? number(video['duration']) ?? 0,
    fps: rate(video['avg_frame_rate']) ?? rate(video['r_frame_rate']) ?? 30,
    videoStart: (number(video['start_time']) ?? start) - start,
    audioStart: (number(audio['start_time']) ?? start) - start,
    bitrate: number(video['bit_rate']),
    sampleRate: number(audio['sample_rate']) ?? 48_000,
    channels: Math.min(2, number(audio['channels']) ?? 2),
  };
};

export const silenceReader = () => {
  const found: Array<Range> = [];
  let open: number | null = null;
  return {
    line: (line: string) => {
      const start = /silence_start: (-?[\d.]+)/.exec(line)?.[1];
      if (start !== undefined) open = Math.max(0, Number(start));
      const end = /silence_end: (-?[\d.]+)/.exec(line)?.[1];
      if (end !== undefined && open !== null) {
        found.push({ start: open, end: Number(end) });
        open = null;
      }
    },
    done: (duration: number): Array<Range> =>
      open === null || duration <= open
        ? [...found]
        : [...found, { start: open, end: duration }],
  };
};

export const progressTime = (line: string): number | null => {
  const micro = /^out_time_(?:us|ms)=(\d+)$/.exec(line.trim())?.[1];
  if (micro !== undefined) return Number(micro) / 1e6;
  const clock = /^out_time=(\d+):(\d+):(\d+(?:\.\d+)?)$/.exec(line.trim());
  if (clock === null) return null;
  return Number(clock[1]) * 3600 + Number(clock[2]) * 60 + Number(clock[3]);
};

export type Encoder = 'videotoolbox' | 'x264';

export const listsVideoToolbox = (encoders: string): boolean =>
  /\sh264_videotoolbox\s/.test(encoders);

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
  return `select='${terms.join('+')}',setpts=N/FRAME_RATE/TB`;
};

export const frames = (
  kept: ReadonlyArray<Range>,
  fps: number,
  origin: number,
): Array<[number, number]> =>
  kept.map((range) => [
    Math.round((range.start - origin) * fps),
    Math.round((range.end - origin) * fps),
  ]);

export const batches = <A>(
  kept: ReadonlyArray<A>,
  most = 80,
): Array<Array<A>> => {
  const found: Array<Array<A>> = [];
  for (let i = 0; i < kept.length; i += most)
    found.push(kept.slice(i, i + most));
  return found;
};

export const FADE_FRAMES = 240;

export const sampleCutter = (
  kept: ReadonlyArray<readonly [number, number]>,
  channels: number,
  fade = FADE_FRAMES,
) => {
  let position = 0;
  let index = 0;
  return (chunk: Float32Array): Float32Array => {
    const count = Math.floor(chunk.length / channels);
    const out = new Float32Array(chunk.length);
    let written = 0;
    for (let frame = 0; frame < count; frame++) {
      const at = position + frame;
      while (index < kept.length && kept[index]![1] <= at) index++;
      const range = kept[index];
      if (range === undefined || at < range[0]) continue;
      const edge = Math.min(at - range[0], range[1] - 1 - at);
      const gain =
        edge >= fade
          ? 1
          : 0.5 - 0.5 * Math.cos((Math.PI * (edge + 0.5)) / fade);
      for (let channel = 0; channel < channels; channel++)
        out[written++] = chunk[frame * channels + channel]! * gain;
    }
    position += count;
    return out.subarray(0, written);
  };
};

export const probe = (file: string) =>
  Effect.gen(function* () {
    const { capture } = yield* Programs;
    const ran = yield* capture('ffprobe', probeArgs(file));
    if (ran.code !== 0)
      return yield* new EdgeFailed({
        message: `ffprobe could not read ${file}: ${ran.tail.slice(-2).join(' ')}`,
      });
    const json = yield* Effect.try({
      try: () => JSON.parse(ran.out) as unknown,
      catch: () =>
        new EdgeFailed({ message: `ffprobe printed no JSON for ${file}` }),
    });
    return readProbe(json);
  });

export const encoder = Effect.flatMap(Programs, ({ capture }) =>
  capture('ffmpeg', ['-hide_banner', '-encoders']),
).pipe(
  Effect.map((ran): Encoder =>
    listsVideoToolbox(ran.out) ? 'videotoolbox' : 'x264',
  ),
);
