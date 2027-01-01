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
    'Say you build a to-do app. It has [tasks], and it must [keep] them somewhere.',
    'That is the job of a [database]. std-toolkit is a library that sits [between] the two.',
    'You [describe] a task once. Then it [saves] your tasks, and [finds] them again, for you.',
    'And when your app [changes|grow], your saved tasks can change with it.',
  ],
  open: 'To see how it does that, let us start with the [database].',
  topics: [database, adapters, limits],
};
