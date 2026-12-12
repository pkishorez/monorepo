import type { Want } from '../../../tables.ts';
import type { Shown } from '../logic/shared/index.ts';

export interface Choice {
  readonly want: Want;
  readonly title: string;
  readonly text: string;
}

const VIDEO: ReadonlyArray<Choice> = [
  {
    want: 'ready',
    title: 'Get it ready',
    text: 'The video, trimmed, and a summary.',
  },
  {
    want: 'summary',
    title: 'Just the summary',
    text: 'What it says, with its transcript. No video.',
  },
  {
    want: 'download',
    title: 'Just the video',
    text: 'As it is, with nothing cut or summed up.',
  },
];

const BOOKMARK: ReadonlyArray<Choice> = [
  {
    want: 'ready',
    title: 'Get it ready',
    text: 'Its text to read, and a summary.',
  },
  {
    want: 'summary',
    title: 'Just the summary',
    text: 'What it says, and its link.',
  },
];

export const choicesOf = (kind: Shown['kind']) =>
  kind === 'video' ? VIDEO : BOOKMARK;

export const chosenOf = (kind: Shown['kind'], want: Want): Want =>
  kind === 'bookmark' && want === 'download' ? 'ready' : want;
