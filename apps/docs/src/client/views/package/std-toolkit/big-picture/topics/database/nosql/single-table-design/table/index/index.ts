import type { Topic } from '../../../../../../../../../shared/big-picture/index.ts';
import { IndexFilm } from './film.tsx';
import { globalAndLocal } from './global-and-local/index.ts';

export const index: Topic = {
  name: 'Index',
  colour: 'ice',
  film: IndexFilm,
  inside: [
    'Now ask which tasks are due [today].',
    'They are in [different groups|spread], so the table would have to look at [every row|every].',
    'That is what an [index] is for. It holds the same rows [again], under a [different key|other].',
    'This time, the group is the [day].',
    'Ask [once more|more], and the tasks for today are next to each other.',
    'So each index gives your app one more [way] to find the same rows.',
    'And when a task [moves] to Friday, std-toolkit moves it in the index too.',
    'Projects can use the same index, so its name is just [index one|plain].',
  ],
  back: 'So the table is ready, but it knows nothing about your app. That is what [entities] are for.',
  nested: [globalAndLocal],
};
