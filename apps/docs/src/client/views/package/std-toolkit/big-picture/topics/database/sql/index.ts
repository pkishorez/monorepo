import type { Topic } from '../../../../../../shared/big-picture/index.ts';
import { SqlFilm } from './film.tsx';

export const sql: Topic = {
  name: 'SQL',
  colour: 'honey',
  film: SqlFilm,
  inside: [
    'In SQL, each kind of thing has its own table: one for [tasks], and one for [projects].',
    'A task does not hold its project. It holds a [number] that points to it.',
    'To see both, you write a [query]. It says what you want, not how to get it.',
    'The database finds the rows, and [joins|join] them when you ask.',
  ],
  back: '[NoSQL|nosql] works in a different way.',
};
