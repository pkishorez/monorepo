import type { Topic } from '../../../../../../../../shared/big-picture/index.ts';
import { SnapshotFilm } from './film.tsx';

export const snapshot: Topic = {
  name: 'Snapshot',
  colour: 'stone',
  film: SnapshotFilm,
  inside: [
    'A snapshot [remembers] what you shipped.',
    'Change a shipped version by [mistake], and it is [refused], before anything is touched.',
  ],
};
