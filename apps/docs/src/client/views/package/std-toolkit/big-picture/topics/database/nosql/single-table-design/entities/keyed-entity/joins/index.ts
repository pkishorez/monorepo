import type { Topic } from '../../../../../../../../../../shared/big-picture/index.ts';
import { JoinsFilm } from './film.tsx';

export const joins: Topic = {
  name: 'Joins',
  colour: 'plum',
  film: JoinsFilm,
  inside: [
    'Say that a task must show the [name] of its project.',
    'You can [ask] for the task, and then ask for its [project].',
    'Or you keep a [copy] of the name on every task, and ask only once.',
    'But then, when the name [changes], you change [every copy|every] too.',
  ],
};
