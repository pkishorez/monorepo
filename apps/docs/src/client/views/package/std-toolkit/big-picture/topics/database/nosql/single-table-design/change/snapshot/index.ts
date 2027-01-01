import type { Topic } from '../../../../../../../../../shared/big-picture/index.ts';
import { persistentOrDisposable } from './persistent-or-disposable/index.ts';
import { SnapshotFilm } from './film.tsx';

export const snapshot: Topic = {
  name: 'Snapshot',
  colour: 'ice',
  film: SnapshotFilm,
  inside: [
    'The table keeps a snapshot: a record of every version that you shipped.',
    'Each time the table is set up, std-toolkit [compares] it with your [code].',
    'If the old rows would no longer fit, it [stops], and nothing is changed.',
  ],
  back: 'And for the really big changes, there is the explicit way: a [migration].',
  nested: [persistentOrDisposable],
};
