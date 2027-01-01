import type { Topic } from '../../../../../../shared/big-picture/index.ts';
import { ManyTablesFilm } from './film.tsx';

export const manyTables: Topic = {
  name: 'Many tables',
  colour: 'honey',
  film: ManyTablesFilm,
  isNotTaken: true,
  inside: [
    'Databases like SQLite use [many tables|kinds]: one for each kind of thing.',
    'To answer a question, you [join] them again.',
  ],
  back: 'But what if it all lived together?',
};
