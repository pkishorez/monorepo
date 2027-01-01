import type { Topic } from '../../../../../../../shared/big-picture/index.ts';
import { TransactionFilm } from './film.tsx';

export const transaction: Topic = {
  name: 'Transaction',
  colour: 'stone',
  film: TransactionFilm,
  inside: [
    'Trip has [two] tasks left. Now you [finish] one.',
    'So two rows must change: the [task], and the [number|count] on its project.',
    'If only one of them is saved, your app shows something [wrong].',
    'A [transaction] saves both changes as one: either [both] are saved, or [neither] is.',
    'It works for all your entities, because they live in the same [table].',
  ],
  back: 'That is how you work with a table. But single table design also has its [pain points|pain-points].',
};
