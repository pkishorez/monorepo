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

const STEPS = {
  waiting: { name: 'Waiting for the download', from: 0, to: 0 },
  model: { name: 'Getting the speech model', from: 0, to: 0.1 },
  listening: { name: 'Finding pauses and fillers', from: 0.1, to: 0.45 },
  judging: { name: 'Looking for ads', from: 0.45, to: 0.55 },
  cutting: { name: 'Cutting', from: 0.55, to: 0.95 },
  summing: { name: 'Writing the summary', from: 0.95, to: 1 },
} as const;

export interface Work {
  readonly name: string;
  readonly done: number;
}

export const workOf = ({ kind, state, progress, edit }: Shown): Work | null => {
  if (state === 'queued')
    return {
      name:
        kind === 'bookmark' ? 'Reading the page' : 'Waiting for its download',
      done: 0,
    };
  if (state === 'downloading')
    return {
      name: kind === 'bookmark' ? 'Reading the page' : 'Downloading',
      done: progress,
    };
  if (state !== 'ready') return null;
  if (edit?.state === 'queued')
    return { name: 'Waiting to be shortened', done: 0 };
  if (edit?.state !== 'working') return null;
  const { name, from, to } = STEPS[edit.step];
  return { name, done: from + (to - from) * edit.progress };
};
