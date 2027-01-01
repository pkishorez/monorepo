import type { Topic } from '../../../../../../../shared/big-picture/index.ts';
import { evolution } from './evolution/index.ts';
import { snapshot } from './snapshot/index.ts';
import { VersionsFilm } from './film.tsx';

export const versions: Topic = {
  name: 'Versions',
  colour: 'sky',
  film: VersionsFilm,
  inside: [
    'Your app will change. So every entity has [versions].',
    'To add something, you write a [new version|new], and leave the [old one|old] as it is.',
    'Old rows [stay where they are|rows]. When one is [read], it comes out in the new [shape].',
  ],
  deeper: [evolution, snapshot],
};
