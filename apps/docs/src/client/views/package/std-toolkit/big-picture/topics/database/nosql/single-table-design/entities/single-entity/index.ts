import type { Topic } from '../../../../../../../../../shared/big-picture/index.ts';
import { SingleEntityFilm } from './film.tsx';

export const singleEntity: Topic = {
  name: 'Single entity',
  colour: 'sand',
  film: SingleEntityFilm,
  inside: [
    'A single entity exists only once, like your settings.',
    'There is only [one], so there is nothing to search for.',
    'Its [name] is its whole key, and it needs no [index].',
    'You [get] it, [set] it, [update] it, or [reset] it.',
    'And if that is all your app needs, you are [done].',
  ],
  back: 'But most things come in [many|keyed-entity].',
};
