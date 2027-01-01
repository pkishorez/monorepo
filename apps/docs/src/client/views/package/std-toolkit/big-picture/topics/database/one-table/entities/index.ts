import type { Topic } from '../../../../../../../shared/big-picture/index.ts';
import { justOne } from './just-one/index.ts';
import { many } from './many/index.ts';
import { EntitiesFilm } from './film.tsx';

export const entities: Topic = {
  name: 'Entities',
  colour: 'honey',
  film: EntitiesFilm,
  inside: [
    'An entity is one [kind of thing|kind] you keep.',
    'In a to-do app, that is a [task], a [project], and your [settings].',
    'Each one says what it [holds], and every row is [checked] against that.',
  ],
  back: 'Keeping them is only half of it. You also have to [find them again|next].',
  deeper: [justOne, many],
};
