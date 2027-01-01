import type { Topic } from '../../../../../../shared/big-picture/index.ts';
import { primaryIndex } from './primary-index/index.ts';
import { secondaryIndex } from './secondary-index/index.ts';
import { TableFilm } from './film.tsx';

export const table: Topic = {
  name: 'Table',
  colour: 'stone',
  film: TableFilm,
  inside: [
    'Here are your tasks. Each one has a [title], and the [project] it belongs to: Trip, or Home.',
    'It has the [day] when it is due. And it has a number that no other task has: its [id].',
    'To find a row again, a table gives it two [keys].',
    'The [partition key|partition] says which group a row is in. Here, we use the project.',
    'So the tasks of [Trip|trip] are one group, and the tasks of [Home|home] are another.',
    'The [sort key|sort] puts the rows of a group in order. Here, we use the id, so [the lowest number comes first|order].',
    'Rows that are kept like this, by two keys, are an [index].',
  ],
  open: 'There are two kinds: the [primary index|primary-index], and the [secondary index|secondary-index].',
  topics: [primaryIndex, secondaryIndex],
};
