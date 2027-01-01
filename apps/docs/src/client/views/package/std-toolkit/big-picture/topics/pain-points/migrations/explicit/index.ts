import type { Topic } from '../../../../../../../shared/big-picture/index.ts';
import { ExplicitFilm } from './film.tsx';

export const explicit: Topic = {
  name: 'Explicit',
  colour: 'clay',
  film: ExplicitFilm,
  inside: [
    'Say each task has its [notes] inside. Now every note should get [a row of its own|own].',
    'A new shape does not help here. The [new rows|absent] do not exist yet.',
    'You make a new [version] of the whole table, and say what each old row [becomes].',
    'std-toolkit [writes] all the new rows beside the old ones. Your app still uses the old ones.',
    'If something goes [wrong] now, nothing has changed for your app.',
    'Only when [every] new row is there, your app [switches].',
    'This is the biggest change you can make, so it gets an explainer of its own.',
  ],
  back: 'So old rows can follow your app. That leaves [joins].',
};
