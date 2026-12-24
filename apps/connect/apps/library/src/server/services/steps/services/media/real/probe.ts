import type { Probe } from '../contract/index.ts';

const recordIn = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : {};

const numberIn = (value: unknown): number | null => {
  const number = typeof value === 'string' ? Number(value) : value;
  return typeof number === 'number' && Number.isFinite(number) ? number : null;
};

const rateIn = (value: unknown): number | null => {
  if (typeof value !== 'string') return null;
  const [top, bottom = 1] = value.split('/').map(Number);
  const rate = (top ?? 0) / bottom;
  return Number.isFinite(rate) && rate > 0 ? rate : null;
};

export const probeIn = (json: unknown): Probe => {
  const all = recordIn(json);
  const streams = Array.isArray(all['streams'])
    ? all['streams'].map(recordIn)
    : [];
  const format = recordIn(all['format']);
  const video = streams.find((one) => one['codec_type'] === 'video') ?? {};
  const heard = streams.find((one) => one['codec_type'] === 'audio');
  const audio = heard ?? {};
  const start = numberIn(format['start_time']) ?? 0;
  return {
    duration: numberIn(format['duration']) ?? numberIn(video['duration']) ?? 0,
    fps: rateIn(video['avg_frame_rate']) ?? rateIn(video['r_frame_rate']) ?? 30,
    videoStart: (numberIn(video['start_time']) ?? start) - start,
    audioStart: (numberIn(audio['start_time']) ?? start) - start,
    bitrate: numberIn(video['bit_rate']),
    soundBitrate: numberIn(audio['bit_rate']),
    sampleRate: numberIn(audio['sample_rate']) ?? 48_000,
    channels: Math.min(2, numberIn(audio['channels']) ?? 2),
    hasSound: heard !== undefined,
    videoDuration: numberIn(video['duration']),
    audioDuration: numberIn(audio['duration']),
  };
};
