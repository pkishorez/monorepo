import type { Topic } from '../../../../../../shared/big-picture/index.ts';
import { transaction } from './transaction/index.ts';
import { OperationsFilm } from './film.tsx';

export const operations: Topic = {
  name: 'Operations',
  colour: 'clay',
  film: OperationsFilm,
  inside: [
    'You [insert] a new task: buy milk, today.',
    'You [query] an access pattern, and get a group: all the tasks [for today|found].',
    'You [get] one task, by its project and its id.',
    'You [update] it: buy milk, on [Friday|friday].',
    'And when you do not need it any more, you [delete] it.',
    'Every keyed entity has these five. And each one works with [one entity|projects] only: here, with projects.',
  ],
  open: 'But sometimes, two changes belong together. That is a [transaction].',
  topics: [transaction],
};
