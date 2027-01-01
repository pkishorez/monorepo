import type { Topic } from '../../../../../../../../shared/big-picture/index.ts';
import { EvolutionFilm } from './film.tsx';

export const evolution: Topic = {
  name: 'Evolution',
  colour: 'sky',
  film: EvolutionFilm,
  inside: [
    'An evolution turns an [old row|old] into the new [shape].',
    'It runs as the row is [read], so there is nothing to migrate first.',
  ],
  back: 'But what stops a change that would break things?',
};
