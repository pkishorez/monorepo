import type { Topic } from '../../../../../shared/big-picture/index.ts';
import { migrations } from './migrations/index.ts';
import { joins } from './joins/index.ts';
import { PainPointsFilm } from './film.tsx';

export const painPoints: Topic = {
  name: 'Pain points',
  colour: 'plum',
  film: PainPointsFilm,
  inside: [
    'With DynamoDB alone, two things are [hard].',
    'Your app [changes], but nothing changes the rows you [already saved|old].',
    'And there are [no joins|joins], like the ones in SQL.',
  ],
  open: 'std-toolkit has an answer to both: first [migrations], then [joins].',
  topics: [migrations, joins],
};
