import type { Topic } from '../../../../../../../../../shared/big-picture/index.ts';
import { SingleEntityFilm } from './film.tsx';

export const singleEntity: Topic = {
  name: 'Single entity',
  colour: 'sand',
  film: SingleEntityFilm,
  inside: [
    'A single entity exists only once, like your settings.',
    'Its [name] is its primary key, so there is nothing to search, and no [index] to think about.',
    'You [get] it, [set] it, [update] it, or [reset] it.',
    'And if that is all your app needs, you are [done].',
  ],
  back: 'But most things come in [many|keyed-entity].',
};
