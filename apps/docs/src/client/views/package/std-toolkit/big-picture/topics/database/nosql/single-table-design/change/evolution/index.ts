import type { Topic } from '../../../../../../../../../shared/big-picture/index.ts';
import { EvolutionFilm } from './film.tsx';

export const evolution: Topic = {
  name: 'Evolution',
  colour: 'leaf',
  film: EvolutionFilm,
  inside: [
    'You do not edit a schema that you shipped. You add a new [version] of it.',
    'And you say [how] to get from the old one to the new one.',
    'The old rows [stay] as they are.',
    'When you [read] one, it comes out in the new [shape].',
    'And when you save it again, it is saved as [version two|two].',
  ],
  back: 'But what if someone edits an old version [by mistake|snapshot]?',
};
