import type { Topic } from '../../../../../shared/big-picture/index.ts';
import { manyTables } from './many-tables/index.ts';
import { oneTable } from './one-table/index.ts';
import { DatabaseFilm } from './film.tsx';

export const database: Topic = {
  name: 'Database',
  colour: 'leaf',
  film: DatabaseFilm,
  inside: [
    'Data is everything your app has to [remember].',
    'A [database] looks after it: it [saves] it, [finds] it, and keeps it [safe].',
  ],
  open: 'There are two kinds, and they think very differently.',
  topics: [manyTables, oneTable],
};
