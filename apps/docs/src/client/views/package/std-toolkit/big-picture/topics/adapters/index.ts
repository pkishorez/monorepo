import type { Topic } from '../../../../../shared/big-picture/index.ts';
import { AdaptersFilm } from './film.tsx';

export const adapters: Topic = {
  name: 'Adapters',
  colour: 'leaf',
  film: AdaptersFilm,
  inside: [
    'An adapter [connects] your table to a real database.',
    'There is one for [DynamoDB|dynamo], [SQLite|sqlite], [D1|d1], and [IndexedDB|idb] in the browser.',
    'SQL databases can do more, but we only use what single table design needs.',
    'So you write your app [once], and it works the same on all of them.',
  ],
  back: 'And what do you [give up|limits]?',
};
