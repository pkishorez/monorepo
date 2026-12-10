const two = (value: number) => String(value).padStart(2, '0');

export const durationOf = (seconds: number | null) => {
  if (seconds === null) return null;
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = Math.floor(seconds % 60);
  return hours > 0
    ? `${hours}:${two(minutes)}:${two(rest)}`
    : `${minutes}:${two(rest)}`;
};

export const sizeOf = (bytes: number | null) => {
  if (bytes === null) return null;
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`;
  return `${Math.max(1, Math.round(bytes / 1e6))} MB`;
};

export const percentOf = (fraction: number) => `${Math.round(fraction * 100)}%`;

export const savedOf = (seconds: number) => {
  const whole = Math.round(seconds);
  if (whole < 60) return `${whole} s`;
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  return rest === 0 ? `${minutes} min` : `${minutes} min ${rest} s`;
};

export const CHOICES = [
  {
    value: 'fillers',
    label: 'Fillers',
    about: 'Only um, uh and the like. Every pause stays.',
  },
  {
    value: 'light',
    label: 'Light',
    about: 'Also long pauses, ads and asks to subscribe.',
  },
  {
    value: 'normal',
    label: 'Normal',
    about: 'Also greetings, small talk, repeats and tangents.',
  },
  {
    value: 'heavy',
    label: 'Heavy',
    about: 'Also anecdotes, known background and long intros.',
  },
] as const;

const STEPS = {
  waiting: 'Waits for the download',
  model: 'Getting the speech model',
  listening: 'Listening',
  judging: 'Looking for ads and filler talk',
  cutting: 'Cutting',
  summing: 'Writing the summary',
} as const;

const SPANS = {
  waiting: [0, 0],
  model: [0, 0.1],
  listening: [0.1, 0.45],
  judging: [0.45, 0.55],
  cutting: [0.55, 0.95],
  summing: [0.95, 1],
} as const;

interface Asked {
  readonly state: 'queued' | 'working' | 'ready' | 'failed';
  readonly step: keyof typeof STEPS;
  readonly progress: number;
}

export const trimDoneOf = (edit: Asked) => {
  if (edit.state === 'ready') return 1;
  if (edit.state !== 'working') return 0;
  const [from, to] = SPANS[edit.step];
  return from + (to - from) * edit.progress;
};

export const trimLineOf = (edit: Asked) => {
  if (edit.state === 'queued')
    return edit.step === 'waiting' ? STEPS.waiting : 'Waiting to trim';
  if (edit.state === 'working')
    return edit.step === 'waiting'
      ? STEPS.waiting
      : `${STEPS[edit.step]} · ${percentOf(trimDoneOf(edit))}`;
  return null;
};
