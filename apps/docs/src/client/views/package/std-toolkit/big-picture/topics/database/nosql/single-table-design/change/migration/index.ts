import type { Topic } from '../../../../../../../../../shared/big-picture/index.ts';
import { MigrationFilm } from './film.tsx';

export const migration: Topic = {
  name: 'Migration',
  colour: 'clay',
  film: MigrationFilm,
  inside: [
    'Maybe you rename an entity, split it in two, or give it a new key.',
    'You make a new [version] of the whole table, and say what each old row [becomes].',
    'std-toolkit [writes] all the new rows beside the old ones, and then it [switches].',
    'The old rows stay until your next migration, so the version [before] is still there.',
  ],
  back: 'That is the whole design. So how does it reach a [real database|adapters]?',
};
