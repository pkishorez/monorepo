import type { Topic } from '../../../../../../../../shared/big-picture/index.ts';
import { IndexFilm } from './film.tsx';

export const index: Topic = {
  name: 'Index',
  colour: 'leaf',
  film: IndexFilm,
  inside: [
    'An index keeps the answer to a question [ready].',
    'When a row [changes], its [place] in the index changes with it.',
  ],
};
