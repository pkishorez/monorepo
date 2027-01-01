import type { Topic } from '../../../../../shared/big-picture/index.ts';
import { migrations } from './migrations/index.ts';
import { joins } from './joins/index.ts';
import { PainPointsFilm } from './film.tsx';

export const painPoints: Topic = {
  name: 'Pain points',
  colour: 'plum',
  film: PainPointsFilm,
  inside: [
    'Two things about single table design are [hard].',
    'Your app [changes], but nothing changes the rows you [already saved|old].',
    'And one query never gives you [a project with its tasks|joins].',
  ],
  open: 'std-toolkit has an answer to both: first [migrations], then [joins].',
  topics: [migrations, joins],
};
