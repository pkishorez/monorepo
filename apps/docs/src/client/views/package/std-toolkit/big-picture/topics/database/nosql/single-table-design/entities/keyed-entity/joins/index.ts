import type { Topic } from '../../../../../../../../../../shared/big-picture/index.ts';
import { JoinsFilm } from './film.tsx';

export const joins: Topic = {
  name: 'Joins',
  colour: 'plum',
  film: JoinsFilm,
  inside: [
    'Say that a task must show the name of its [project].',
    'You can [ask] a second question, or keep a [copy] of the name on the task.',
  ],
};
