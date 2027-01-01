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
    'Tasks, projects and settings do not get a table [each].',
    'They all live in [one], side by side.',
    'To tell them apart, every row has a [key] that says what it is.',
    'And the key puts rows that you read together [next to each other|together].',
  ],
  open: 'There are three things to understand: the [table], its [entities], and how you [change] them over time.',
  topics: [table, entities, change],
};
