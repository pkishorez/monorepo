import type { Topic } from '../../../../../../../../../../shared/big-picture/index.ts';
import { NewQuestionFilm } from './film.tsx';

export const newQuestion: Topic = {
  name: 'New question',
  colour: 'leaf',
  film: NewQuestionFilm,
  inside: [
    'You can add an access pattern later, with a new [index].',
    'std-toolkit puts the [old rows|rows] in it for you.',
  ],
};
