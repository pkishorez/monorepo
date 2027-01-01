import type { Topic } from '../../../../../../../../shared/big-picture/index.ts';
import { AccessPatternsFilm } from './film.tsx';

export const accessPatterns: Topic = {
  name: 'Access patterns',
  colour: 'leaf',
  film: AccessPatternsFilm,
  inside: [
    'An access pattern is a [question] that your app asks about one entity.',
    'The first one is: which tasks are in this [project]? It uses the [primary index|primary].',
    'You pick the [partition key|partition]: the project. The [sort key|sort] is always the id.',
    'The second one is: which tasks are due [today]? It uses the secondary index, [GSI one|gsi].',
    'You give it a [name], by day, and pick its partition key: the [day].',
    'From now on, std-toolkit [fills in|fills] these keys for every task.',
    'So your app can ask [both] questions, and each answer is one group.',
    'Projects can use [GSI one too|shared], for a question of their own. They get their own partitions, so nothing mixes.',
  ],
  back: 'Now the table and the entities are ready. So let us [work with them|operations].',
};
