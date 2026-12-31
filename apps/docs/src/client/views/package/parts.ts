import type { Lesson } from '../shared/story/index.ts';
import { bigPicture } from './std-toolkit/big-picture/index.ts';

interface Part {
  readonly name: string;
  readonly about: string;
  readonly lessons: readonly Lesson[];
}

const bigPictures: Readonly<Record<string, readonly Lesson[]>> = {
  'std-toolkit': bigPicture,
};

export const partsIn = (name: string): readonly Part[] => [
  {
    name: 'Big picture',
    about: 'What it is, step by step.',
    lessons: bigPictures[name] ?? [],
  },
  { name: 'Workflow', about: 'How you use it, step by step.', lessons: [] },
  { name: 'Internals', about: 'How it works, step by step.', lessons: [] },
];

export const lessonsIn = (name: string) =>
  partsIn(name).flatMap(({ lessons }) => lessons);
