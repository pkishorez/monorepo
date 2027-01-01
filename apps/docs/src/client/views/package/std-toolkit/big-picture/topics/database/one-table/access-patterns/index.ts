import type { Topic } from '../../../../../../../shared/big-picture/index.ts';
import { keys } from './keys/index.ts';
import { index } from './index/index.ts';
import { AccessPatternsFilm } from './film.tsx';

export const accessPatterns: Topic = {
  name: 'Access patterns',
  colour: 'plum',
  film: AccessPatternsFilm,
  inside: [
    'An access pattern is a [question] your app will ask.',
    'Like: [which tasks are in this project?|example]',
    'You say it up front, so the rows are already in [order] when you ask.',
  ],
  back: 'And all of that works, until something [changes|next].',
  deeper: [keys, index],
};
