import type { Topic } from '../../../../../../../shared/big-picture/index.ts';
import { ExplicitFilm } from './film.tsx';

export const explicit: Topic = {
  name: 'Explicit',
  colour: 'clay',
  film: ExplicitFilm,
  inside: [
    'Say that each project should get [a row of its own|own].',
    'Reading an old row in a new shape does not help here. The [new rows|absent] do not exist yet.',
    'You make a new [version] of the whole table, and say what each old row [becomes].',
    'std-toolkit [writes] all the new rows beside the old ones. Your app still uses the old ones.',
    'If something goes [wrong] now, nothing has changed for your app.',
    'Only when [every] new row is there, your app [switches].',
  ],
  back: 'So that was the first pain point. The second one is [joins].',
};
