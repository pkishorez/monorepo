import type { Shown } from '../../logic/shared/index.ts';

const two = (value: number) => String(value).padStart(2, '0');

export const clock = (seconds: number) => {
  const whole = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  return hours > 0
    ? `${hours}:${two(minutes)}:${two(whole % 60)}`
    : `${minutes}:${two(whole % 60)}`;
};

export const span = (seconds: number) => {
  if (seconds < 10) return `${seconds.toFixed(1)}s`;
  const whole = Math.round(seconds);
  if (whole < 60) return `${whole}s`;
  const rest = whole % 60;
  const minutes = Math.floor(whole / 60);
  return rest === 0 ? `${minutes}m` : `${minutes}m ${rest}s`;
};

export const percent = (share: number) => `${Math.round(share * 100)}%`;

export const megabytes = (size: number) =>
  size >= 1e9
    ? `${(size / 1e9).toFixed(1)} GB`
    : `${Math.max(1, Math.round(size / 1e6))} MB`;

const TRIMS = {
  waiting: [0, 0],
  model: [0, 0.1],
  listening: [0.1, 0.45],
  judging: [0.45, 0.55],
  cutting: [0.55, 0.95],
  summing: [0.95, 1],
} as const;

const SUMS = { ...TRIMS, listening: [0.1, 0.8], summing: [0.8, 1] } as const;

export interface Work {
  readonly name: string;
  readonly done: number;
}

export const workOf = ({
  kind,
  want,
  state,
  progress,
  edit,
}: Shown): Work | null => {
  if (state === 'queued' || state === 'downloading')
    return {
      name: kind === 'bookmark' ? 'Reading the page' : 'Downloading',
      done: state === 'queued' ? 0 : progress,
    };
  if (state !== 'ready') return null;
  if (edit?.state !== 'queued' && edit?.state !== 'working') return null;
  const [from, to] = (want === 'summary' ? SUMS : TRIMS)[edit.step];
  return {
    name:
      want === 'summary' || edit.step === 'summing' ? 'Summing up' : 'Trimming',
    done: edit.state === 'queued' ? 0 : from + (to - from) * edit.progress,
  };
};
