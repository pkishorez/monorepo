import type { Topic } from '../../../../../../../../../../shared/big-picture/index.ts';
import { GlobalAndLocalFilm } from './film.tsx';

export const globalAndLocal: Topic = {
  name: 'Global and local',
  colour: 'ice',
  film: GlobalAndLocalFilm,
  inside: [
    'A [local] index keeps the same groups, and only changes the [order] inside them.',
    'A [global] index can make [new groups|groups], like our days.',
    'In DynamoDB, you can add a global index [later], but a local one must be there from the [start].',
  ],
};
