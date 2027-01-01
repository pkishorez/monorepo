import type { Topic } from '../../../../../../../../../shared/big-picture/index.ts';
import { MigrationFilm } from './film.tsx';

export const migration: Topic = {
  name: 'Migration',
  colour: 'clay',
  film: MigrationFilm,
  inside: [
    'Some changes are too big for one row. Say each project should get [a row of its own|own].',
    'You make a new [version] of the whole table, and say what each old row [becomes].',
    'std-toolkit [writes] all the new rows beside the old ones. Your app still uses the old ones.',
    'If something goes [wrong] now, nothing has changed for your app.',
    'Only when [every] new row is there, your app [switches].',
    'The old rows stay until your next migration, so the version [before] is still there.',
  ],
  back: 'That is the whole design. So how does it reach a [real database|adapters]?',
};
