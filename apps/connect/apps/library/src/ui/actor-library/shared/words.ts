import type {
  Settings,
  Shorten,
  Status,
  Step,
} from '../../../server/rpc/library/contract/index.ts';

export const SHORTENS: ReadonlyArray<{
  readonly value: Shorten;
  readonly label: string;
  readonly what: string;
}> = [
  {
    value: 'None',
    label: 'Not at all',
    what: 'Keeps only the whole video.',
  },
  {
    value: 'Fillers',
    label: 'Only pauses',
    what: 'Cuts silences and every “um”.',
  },
  {
    value: 'Light',
    label: 'A little',
    what: 'Cuts pauses, ads and asking for likes.',
  },
  {
    value: 'Normal',
    label: 'Normal',
    what: 'Cuts ads and talk that adds little.',
  },
  {
    value: 'Heavy',
    label: 'A lot',
    what: 'Keeps only what matters most.',
  },
];

export const FIRST_SETTINGS: Settings = { shorten: 'Normal', summary: true };

export const clock = (seconds: number) => {
  const whole = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor(whole / 60) % 60;
  const rest = `${whole % 60}`.padStart(2, '0');
  return hours > 0
    ? `${hours}:${`${minutes}`.padStart(2, '0')}:${rest}`
    : `${minutes}:${rest}`;
};

export const spell = (seconds: number) => {
  const whole = Math.max(0, Math.round(seconds));
  if (whole < 60) return `${whole} sec`;
  const minutes = Math.round(whole / 60);
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  const hours = Math.floor(minutes / 60);
  return rest === 0 ? `${hours} hr` : `${hours} hr ${rest} min`;
};

export const megabytes = (bytes: number) => {
  const size = bytes / 1_000_000;
  if (size >= 1000) return `${(size / 1000).toFixed(1)} GB`;
  return `${Math.max(1, Math.round(size))} MB`;
};

const DOING: Readonly<Record<Step, string>> = {
  Describe: 'Looking it up',
  Download: 'Downloading',
  Listen: 'Listening',
  FindCuts: 'Finding what to cut',
  Cut: 'Shortening',
  Summarise: 'Summing it up',
};

const HAS_PERCENT: ReadonlyArray<Step> = ['Download', 'Listen', 'Cut'];

export const FAILED: Readonly<Record<Step, string>> = {
  Describe: 'Couldn’t find this video',
  Download: 'Couldn’t download it',
  Listen: 'Couldn’t make out the words',
  FindCuts: 'Couldn’t find what to cut',
  Cut: 'Couldn’t shorten it',
  Summarise: 'Couldn’t sum it up',
};

export const percent = (part: number) =>
  Math.min(100, Math.max(0, Math.floor(part * 100)));

export const shownProgress = (status: Status) =>
  status._tag === 'Working' && HAS_PERCENT.includes(status.step)
    ? percent(status.progress)
    : null;

export const statusWords = (status: Status): string | null => {
  switch (status._tag) {
    case 'Waiting':
      return 'Waiting its turn';
    case 'Working': {
      const done = shownProgress(status);
      const doing =
        status.getting === null
          ? DOING[status.step]
          : 'Getting ready to listen';
      return done === null ? doing : `${doing} ${done}%`;
    }
    case 'Failed':
      return FAILED[status.step];
    case 'Deleting':
      return 'Deleting';
    case 'Ready':
      return null;
  }
};
