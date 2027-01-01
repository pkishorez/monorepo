import type { Topic } from '../../../../../../../../../shared/big-picture/index.ts';
import { joins } from './joins/index.ts';
import { newQuestion } from './new-question/index.ts';
import { KeyedEntityFilm } from './film.tsx';

export const keyedEntity: Topic = {
  name: 'Keyed entity',
  colour: 'honey',
  film: KeyedEntityFilm,
  inside: [
    'A keyed entity is a collection, like tasks, where each one has its own [id].',
    'You start with the schema: what does a task [hold]?',
    'Then you think about how you will want to [find] your tasks.',
    'Maybe all tasks in one [project], or all tasks that are [due] today.',
    'Each of these is an [access pattern|pattern].',
    'For each one, you say which field makes the [group].',
    'The first uses the [primary key|primary]. The second uses [index one|index].',
    'Now you [save] a new task, and std-toolkit puts it in [both places|both].',
    'So when you ask, the right rows are already [together].',
  ],
  back: 'Sometimes, two changes must happen [together|transaction].',
  nested: [joins, newQuestion],
};
