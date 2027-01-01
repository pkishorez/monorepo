import type { Topic } from '../../../../../../../../shared/big-picture/index.ts';
import { singleEntity } from './single-entity/index.ts';
import { keyedEntity } from './keyed-entity/index.ts';
import { transaction } from './transaction/index.ts';
import { EntitiesFilm } from './film.tsx';

export const entities: Topic = {
  name: 'Entities',
  colour: 'ice',
  film: EntitiesFilm,
  inside: [
    'An entity is one kind of thing in your app, like a [task], a [project], or your [settings].',
    'You tell std-toolkit what each one looks like. That is its [schema].',
    'A task has a [title], which is text. It is [done], or not. And it has a [day].',
    'When you [save] a task, it is [checked] against the schema first.',
    'If something does not [fit], it is [not saved|refused].',
  ],
  open: 'Some things exist only [once|single-entity], and others come in [many|keyed-entity].',
  topics: [singleEntity, keyedEntity, transaction],
};
