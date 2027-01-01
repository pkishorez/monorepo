import type { Topic } from '../../../../shared/big-picture/index.ts';
import { database } from './database/index.ts';

export const topics: Topic = {
  name: 'std-toolkit',
  colour: 'stone',
  inside: ['std-toolkit looks after your app’s data.'],
  open: 'It all starts with a [database|next].',
  topics: [database],
};
