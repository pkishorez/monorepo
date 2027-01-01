import type { Topic } from '../../../../../../shared/big-picture/index.ts';
import { SqlFilm } from './film.tsx';

export const sql: Topic = {
  name: 'SQL',
  colour: 'honey',
  film: SqlFilm,
  inside: [
    'In SQL, you say what you want, and the database works out how to [get] it.',
    'Each kind of thing has its own [table], and a query can [join] them.',
  ],
  back: '[NoSQL|nosql] works in a different way.',
};
