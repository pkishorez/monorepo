import type { Topic } from '../../../../../../../../shared/big-picture/index.ts';
import { index } from './index/index.ts';
import { TableFilm } from './film.tsx';

export const table: Topic = {
  name: 'Table',
  colour: 'stone',
  film: TableFilm,
  inside: [
    'Here is a table with four tasks.',
    'To find a row again, every row needs a [key], and a key has two parts.',
    'The first is the [partition key|partition]. It says which group a row is in. Here, we take the [project].',
    'The second is the [sort key|sort]. It gives a row its [place] in the group.',
    'Together, they are the [primary key|primary].',
    'Now [ask] for the tasks in Trip. The table goes [straight to that group|group], and reads it from top to bottom.',
  ],
  open: 'That is one way to find your tasks. To find them in another way, you need an [index].',
  topics: [index],
};
