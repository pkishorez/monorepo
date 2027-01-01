import type { Topic } from '../../../../../../../../shared/big-picture/index.ts';
import { KeysFilm } from './film.tsx';

export const keys: Topic = {
  name: 'Keys',
  colour: 'plum',
  film: KeysFilm,
  inside: ['A [key] finds one [row] at once.'],
  back: 'But you won’t always know the key.',
};
