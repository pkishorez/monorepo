import type { Topic } from '../../../../shared/big-picture/index.ts';
import { database } from './database/index.ts';
import { adapters } from './adapters/index.ts';
import { limits } from './limits/index.ts';
import { StdToolkitFilm } from './film.tsx';

export const topics: Topic = {
  name: 'std-toolkit',
  colour: 'stone',
  film: StdToolkitFilm,
  inside: [
    'std-toolkit is a library that sits [between] your app and your database.',
    'You [describe] your data once, and it [talks] to the database for you.',
    'It saves your data, [checks] its shape, and helps it [change|grow] as your app grows.',
  ],
  open: 'To see how it does that, let us start with the [database].',
  topics: [database, adapters, limits],
};
