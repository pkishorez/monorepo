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
    'Each one has a [schema], which says what it looks like.',
    'Every time you [save] one or read one, std-toolkit [checks] it against that schema.',
  ],
  open: 'Some things exist only [once|single-entity], and others come in [many|keyed-entity].',
  topics: [singleEntity, keyedEntity, transaction],
};
