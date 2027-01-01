import type { Topic } from '../../../../../../../shared/big-picture/index.ts';
import { table } from './table/index.ts';
import { entities } from './entities/index.ts';
import { change } from './change/index.ts';
import { SingleTableDesignFilm } from './film.tsx';

export const singleTableDesign: Topic = {
  name: 'Single table design',
  colour: 'leaf',
  film: SingleTableDesignFilm,
  inside: [
    'That is where our name comes from: [S, T, D|letters].',
    'One [table] is all you need, and everything your app keeps [lives] in it.',
    'You decide how you will read your data first, and keep it [ready] for that.',
  ],
  open: 'There are three things to understand: the [table], its [entities], and how you [change] them over time.',
  topics: [table, entities, change],
};
