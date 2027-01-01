import type { Topic } from '../../../../../shared/big-picture/index.ts';
import { sql } from './sql/index.ts';
import { nosql } from './nosql/index.ts';
import { DatabaseFilm } from './film.tsx';

export const database: Topic = {
  name: 'Database',
  colour: 'clay',
  film: DatabaseFilm,
  inside: [
    'While your app is open, it holds your [tasks] itself.',
    '[Close|close] it, and they are [gone].',
    'So an app also keeps them in a database. There, they [stay].',
    'When you open the app [again], it [asks] the database for them.',
  ],
  open: 'There are two big families: [SQL|sql] and [NoSQL|nosql].',
  topics: [sql, nosql],
};
