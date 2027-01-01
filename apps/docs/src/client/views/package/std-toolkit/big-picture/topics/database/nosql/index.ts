import type { Topic } from '../../../../../../shared/big-picture/index.ts';
import { singleTableDesign } from './single-table-design/index.ts';
import { NosqlFilm } from './film.tsx';

export const nosql: Topic = {
  name: 'NoSQL',
  colour: 'stone',
  film: NosqlFilm,
  inside: [
    'NoSQL comes in many styles, but we only care about [one].',
    'It was made popular by [DynamoDB|dynamo], and it keeps everything in one [table].',
  ],
  open: 'It is called [single table design|single-table-design].',
  topics: [singleTableDesign],
};
