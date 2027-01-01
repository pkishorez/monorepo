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
    'Bringing them along is called a migration.',
    'An [implicit] one gives each old row a new shape. An [explicit] one makes new rows out of the old ones.',
  ],
  open: 'Most of the time, the [implicit] way is enough.',
  topics: [implicit, explicit],
};
