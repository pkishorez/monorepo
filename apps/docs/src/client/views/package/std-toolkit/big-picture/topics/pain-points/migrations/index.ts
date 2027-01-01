import type { Topic } from '../../../../../../shared/big-picture/index.ts';
import { implicit } from './implicit/index.ts';
import { explicit } from './explicit/index.ts';
import { MigrationsFilm } from './film.tsx';

export const migrations: Topic = {
  name: 'Migrations',
  colour: 'clay',
  film: MigrationsFilm,
  inside: [
    'Your app is out, and people have [saved] tasks.',
    'Now you want something [new]: a task should say [who] does it.',
    'But the tasks that are already saved do [not have that|missing].',
    'There are two ways to bring them along: an [implicit] one, and an [explicit] one.',
  ],
  open: 'Most of the time, the [implicit] way is enough.',
  topics: [implicit, explicit],
};
