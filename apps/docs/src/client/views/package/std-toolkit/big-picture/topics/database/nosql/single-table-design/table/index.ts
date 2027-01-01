import type { Topic } from '../../../../../../../../shared/big-picture/index.ts';
import { globalAndLocal } from './global-and-local/index.ts';
import { TableFilm } from './film.tsx';

export const table: Topic = {
  name: 'Table',
  colour: 'stone',
  film: TableFilm,
  inside: [
    'A table is a list of [rows], and every row has a [key].',
    'The key has two parts: a [partition key|partition] and a [sort key|sort].',
    'The partition key says which [group] a row is in.',
    'The sort key gives it a [place] in that group.',
    'Together, they are the [primary key|primary], and it finds rows in one way.',
    'To find them in another way, you add an [index]: the same rows, under another key.',
    'You do not name an index after one question. You just call it [index one|plain].',
    'That is because all your entities will [share] it.',
  ],
  back: 'So the table is ready, but it knows nothing about your app. That is what [entities] are for.',
  nested: [globalAndLocal],
};
