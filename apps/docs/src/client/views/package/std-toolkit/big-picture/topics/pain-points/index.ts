import type { Topic } from '../../../../../shared/big-picture/index.ts';
import { migrations } from './migrations/index.ts';
import { joins } from './joins/index.ts';
import { PainPointsFilm } from './film.tsx';

export const painPoints: Topic = {
  name: 'Pain points',
  colour: 'plum',
  film: PainPointsFilm,
  inside: [
    'Single table design has two pain points: [migrations|first], and [joins|second].',
  ],
  open: 'We will start with [migrations].',
  topics: [migrations, joins],
};
