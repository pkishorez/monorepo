import type { Topic } from '../../../../../../../shared/big-picture/index.ts';
import { PrimaryIndexFilm } from './film.tsx';

export const primaryIndex: Topic = {
  name: 'Primary index',
  colour: 'honey',
  film: PrimaryIndexFilm,
  inside: [
    'Every table has one primary index. It gives each row its one place.',
    '[Ask|ask] for the tasks in Trip. They are one group, so one query [finds them all|found].',
    'Now ask for [task three|three] in Trip. The two keys lead [straight to it|straight].',
    'So with the primary index, you get a whole group, or one row.',
  ],
  back: 'But not every question is [about a project|secondary-index].',
};
