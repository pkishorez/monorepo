import type { Topic } from '../../../../../../../../shared/big-picture/index.ts';
import { evolution } from './evolution/index.ts';
import { snapshot } from './snapshot/index.ts';
import { migration } from './migration/index.ts';
import { ChangeFilm } from './film.tsx';

export const change: Topic = {
  name: 'Change',
  colour: 'plum',
  film: ChangeFilm,
  inside: [
    'Your app is out, and people have [saved] tasks.',
    'Now you want something [new]: a task should say [who] does it.',
    'But the tasks that are already saved do [not have that|missing].',
    'There are two ways to bring them along: an [implicit] one, and an [explicit] one.',
  ],
  open: 'The implicit way is called [evolution].',
  topics: [evolution, snapshot, migration],
};
