import type { Topic } from '../../../../../../../shared/big-picture/index.ts';
import { SingleEntityFilm } from './film.tsx';

export const singleEntity: Topic = {
  name: 'Single entity',
  colour: 'sand',
  film: SingleEntityFilm,
  inside: [
    'Your app has its settings only [once].',
    'So the [primary index|primary] is all they need, and their key is just their [name].',
    'There is nothing to search for. You [get] them, [set] them, [update] them, or [reset] them.',
  ],
  back: 'But most things come in [many|keyed-entity].',
};
