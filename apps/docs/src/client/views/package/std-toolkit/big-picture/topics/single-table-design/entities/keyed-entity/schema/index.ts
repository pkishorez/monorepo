import type { Topic } from '../../../../../../../../shared/big-picture/index.ts';
import { SchemaFilm } from './film.tsx';

export const schema: Topic = {
  name: 'Schema',
  colour: 'plum',
  film: SchemaFilm,
  inside: [
    'A schema says what a task [holds]: an id, a title, a project, and a day.',
    'It is a normal [Effect Schema|effect], so every field has a [type].',
    'Each time you [save] a task, it is [checked] against the schema.',
    'If something does not [fit], it is [refused], and never gets into your table.',
    'And it is checked again when you [read] it. So nothing wrong comes [out] either.',
  ],
  back: 'So that is what a task looks like. To find it, you need [access patterns|access-patterns].',
};
