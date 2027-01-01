import type { Topic } from '../../../../../../../shared/big-picture/index.ts';
import { SecondaryIndexFilm } from './film.tsx';

export const secondaryIndex: Topic = {
  name: 'Secondary index',
  colour: 'ice',
  film: SecondaryIndexFilm,
  inside: [
    'Which tasks are due [today]? One is in Trip, and one is in Home. So the primary index [does not help|fails].',
    'A [secondary index|secondary] holds the same tasks again, but with two other keys.',
    'Here, the partition key is the [day]. So the tasks for today are one group, and the tasks for Friday are another.',
    'For the sort key, we use the [title]. So each group goes from A to Z.',
    'Ask [again], and one query [finds|found] the tasks for today.',
    'And when you move a task to [Friday|friday], it goes to the other group by itself.',
    'So for a new question, you can add a new index. The tasks are [the same|same], only the groups are different.',
  ],
  back: 'The table is ready. What goes into it, you say with [entities].',
};
