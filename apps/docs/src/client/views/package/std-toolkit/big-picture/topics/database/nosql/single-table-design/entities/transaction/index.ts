import type { Topic } from '../../../../../../../../../shared/big-picture/index.ts';
import { TransactionFilm } from './film.tsx';

export const transaction: Topic = {
  name: 'Transaction',
  colour: 'stone',
  film: TransactionFilm,
  inside: [
    'You [finish] a task, and its project must [count] it.',
    'A transaction saves both changes as [one]: either both are saved, or neither is.',
    'It works for all your entities, because they live in the same [table].',
  ],
  back: 'That is how you model your app. But your app will not [stay the same|change].',
};
