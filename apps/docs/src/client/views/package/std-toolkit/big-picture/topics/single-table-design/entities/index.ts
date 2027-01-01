import type { Topic } from '../../../../../../shared/big-picture/index.ts';
import { singleEntity } from './single-entity/index.ts';
import { keyedEntity } from './keyed-entity/index.ts';
import { EntitiesFilm } from './film.tsx';

export const entities: Topic = {
  name: 'Entities',
  colour: 'ice',
  film: EntitiesFilm,
  inside: [
    'An entity is one kind of thing in your app, like a [task], a [project], or your [settings].',
    'They all [share] the same table.',
    'But each one has its [own] partitions, so they never mix.',
    'Some things exist only [once], and others come in [many].',
  ],
  open: 'The first kind is a [single entity|single-entity], and the second is a [keyed entity|keyed-entity].',
  topics: [singleEntity, keyedEntity],
};
