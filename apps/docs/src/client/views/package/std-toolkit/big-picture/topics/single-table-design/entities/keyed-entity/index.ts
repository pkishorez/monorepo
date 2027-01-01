import type { Topic } from '../../../../../../../shared/big-picture/index.ts';
import { KeyedEntityFilm } from './film.tsx';

export const keyedEntity: Topic = {
  name: 'Keyed entity',
  colour: 'honey',
  film: KeyedEntityFilm,
  inside: [
    'You have many tasks, so each one has an [id].',
    'You say two things about a task: what it [holds], and how you [find] it.',
    'What it holds is called its [schema]: an id, a title, a project, and a day.',
    'Each time you save a task, it is [checked]. [Without a title|untitled], it is [refused].',
    'And it is checked again when you read it. So every task you get is [complete].',
    'Now, how do you find a task? You say [what your app will ask|asks].',
    'Which tasks are in [this project|project]? That question uses the primary index. So its partition key is the [project|projectkey].',
    'Which tasks are due [today]? That one uses a secondary index, and its partition key is the [day].',
    'A question, with its index, is called an [access pattern|pattern].',
    'From now on, std-toolkit [fills in|fills] the keys of every task for you.',
    'A schema, and its access patterns. [Together|together], that is a keyed entity.',
  ],
  back: 'But some things exist [only once|single-entity].',
};
