import type { Topic } from '../../../../../../../shared/big-picture/index.ts';
import { schema } from './schema/index.ts';
import { accessPatterns } from './access-patterns/index.ts';
import { KeyedEntityFilm } from './film.tsx';

export const keyedEntity: Topic = {
  name: 'Keyed entity',
  colour: 'honey',
  film: KeyedEntityFilm,
  inside: [
    'You have [many] tasks, so each one gets its own [id].',
    'You tell std-toolkit two things about them: what a task [looks like|looks], and how you want to [find] it.',
  ],
  open: 'The first is its [schema], and the second its [access patterns|access-patterns].',
  topics: [schema, accessPatterns],
};
