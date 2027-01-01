import type { Topic } from '../../../../../../shared/big-picture/index.ts';
import { TableFilm } from './film.tsx';

export const table: Topic = {
  name: 'Table',
  colour: 'stone',
  film: TableFilm,
  inside: [
    'Here is a table with four tasks. To find them again, you need an [index].',
    'An index has two keys. The [partition key|partition] says which [group] a row is in. Here, that is the project.',
    'The [sort key|sort] gives the row its [place] in that group.',
    'Every table has one index like this: the [primary index|primary].',
    'Now [ask] for the tasks in Trip. They are one group, so they are found [at once|found].',
    'But which tasks are due [today]? They are in [different groups|spread], so this index [does not help|fails].',
    'For that, you add a [secondary index|secondary]. It holds the same rows, in [other groups|regrouped]: here, by day.',
    'Ask again, and the tasks for today are [next to each other|beside].',
    'A secondary index gets a plain name, like [GSI one|gsi], because all your entities can use it.',
    'And that is all a table is: one primary index, and secondary indexes [when you need them|all].',
  ],
  back: 'A table only knows keys. What is in a row, you say with [entities].',
};
