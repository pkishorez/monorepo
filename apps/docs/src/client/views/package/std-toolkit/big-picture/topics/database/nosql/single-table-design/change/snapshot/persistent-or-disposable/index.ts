import type { Topic } from '../../../../../../../../../../shared/big-picture/index.ts';
import { PersistentOrDisposableFilm } from './film.tsx';

export const persistentOrDisposable: Topic = {
  name: 'Persistent or disposable',
  colour: 'sand',
  film: PersistentOrDisposableFilm,
  inside: [
    'A [persistent] table holds the only copy, so a change that breaks it is [refused].',
    'A [disposable] table is just a copy, like the one in a browser. It can be [emptied], and filled [again].',
  ],
};
