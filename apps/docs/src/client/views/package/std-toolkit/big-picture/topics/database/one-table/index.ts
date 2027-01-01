import type { Topic } from '../../../../../../shared/big-picture/index.ts';
import { entities } from './entities/index.ts';
import { accessPatterns } from './access-patterns/index.ts';
import { versions } from './versions/index.ts';
import { OneTableFilm } from './film.tsx';

export const oneTable: Topic = {
  name: 'One table',
  colour: 'clay',
  film: OneTableFilm,
  inside: [
    'Databases like DynamoDB work best with [one table|table] that holds [everything].',
    'What you ask for together is kept [together], so there is nothing to join.',
    'This is called [single table design|name], and std-toolkit follows it on every database.',
  ],
  back: 'This is the way we take, so the map goes on from here.',
  open: 'It needs to know three things: what you keep, what you ask, and how it changes.',
  topics: [entities, accessPatterns, versions],
};
