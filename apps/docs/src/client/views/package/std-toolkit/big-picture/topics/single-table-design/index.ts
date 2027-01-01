import type { Topic } from '../../../../../shared/big-picture/index.ts';
import { table } from './table/index.ts';
import { entities } from './entities/index.ts';
import { operations } from './operations/index.ts';
import { SingleTableDesignFilm } from './film.tsx';

export const singleTableDesign: Topic = {
  name: 'Single table design',
  colour: 'leaf',
  film: SingleTableDesignFilm,
  inside: [
    'In SQL, tasks, projects and settings each get [a table of their own|sql].',
    'In single table design, all the rows live in [one table|one].',
    'The idea comes from DynamoDB, and [Rick Houlihan|rick] made it popular.',
    'There, the rows of a table are kept in groups, called [partitions].',
    'One partition can hold [a project and all its tasks|mixed], so one query reads them [together]. That is how you join there.',
    'But what comes back is [a mix|mix], and your app has to sort it out.',
    'So we made one change, to keep it simple. In std-toolkit, a partition holds only [one kind|ours] of thing.',
    'One query gives you [tasks|only], or projects, but never both.',
  ],
  open: 'The rest is the same idea. You only think about two things: the [table], and its [entities]. Then you [work with them|operations].',
  topics: [table, entities, operations],
};
