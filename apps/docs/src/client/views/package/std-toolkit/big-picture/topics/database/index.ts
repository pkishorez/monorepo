import type { Topic } from '../../../../../shared/big-picture/index.ts';
import { sql } from './sql/index.ts';
import { nosql } from './nosql/index.ts';
import { DatabaseFilm } from './film.tsx';

export const database: Topic = {
  name: 'Database',
  colour: 'clay',
  film: DatabaseFilm,
  inside: [
    'A database keeps what your app must [remember], and [finds] it again.',
  ],
  open: 'There are two big families: [SQL|sql] and [NoSQL|nosql].',
  topics: [sql, nosql],
};
