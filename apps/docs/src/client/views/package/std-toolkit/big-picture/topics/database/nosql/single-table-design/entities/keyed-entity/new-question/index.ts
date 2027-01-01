import type { Topic } from '../../../../../../../../../../shared/big-picture/index.ts';
import { NewQuestionFilm } from './film.tsx';

export const newQuestion: Topic = {
  name: 'New question',
  colour: 'leaf',
  film: NewQuestionFilm,
  inside: [
    'Later, your app may want to find all [open] tasks.',
    'You add an access pattern, and a new [index] for it.',
    'The next time the table is set up, std-toolkit puts the [old rows|rows] in it for you.',
  ],
};
