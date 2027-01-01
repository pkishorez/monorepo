import type { Topic } from '../../../../../../shared/big-picture/index.ts';
import { JoinsFilm } from './film.tsx';

export const joins: Topic = {
  name: 'Joins',
  colour: 'honey',
  film: JoinsFilm,
  inside: [
    'Say you want a [project], and all its [tasks].',
    'In SQL, you write [one query|sql], and the database [joins|joined] them for you.',
    'Here, you ask [two questions|two]: one for the project, and one for its tasks.',
    'Then your app puts them [together].',
    'So joins are possible, but you write them yourself. For [three] kinds of things, you need three queries.',
    'It is the same with [totals]. To count your tasks, your app reads them, and [counts] them itself.',
    'That is by design, and it is a great fit for a [sync engine|sync].',
    'It keeps the rows in the browser, and there, a tool like [TanStack DB|tanstack] joins them for you.',
  ],
  back: 'One question is left. Who makes sure that nobody [breaks|agent-ready] all this?',
};
