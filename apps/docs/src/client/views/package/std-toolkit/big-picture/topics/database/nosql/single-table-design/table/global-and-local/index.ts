import type { Topic } from '../../../../../../../../../shared/big-picture/index.ts';
import { GlobalAndLocalFilm } from './film.tsx';

export const globalAndLocal: Topic = {
  name: 'Global and local',
  colour: 'ice',
  film: GlobalAndLocalFilm,
  inside: [
    'A [local] index keeps the same groups, and only changes the order.',
    'A [global] index can change both.',
    'In DynamoDB, you can add a global index later, but a local one must be there from the [start].',
  ],
};
