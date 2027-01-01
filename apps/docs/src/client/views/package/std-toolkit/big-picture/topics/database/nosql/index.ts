import type { Topic } from '../../../../../../shared/big-picture/index.ts';
import { singleTableDesign } from './single-table-design/index.ts';
import { NosqlFilm } from './film.tsx';

export const nosql: Topic = {
  name: 'NoSQL',
  colour: 'stone',
  film: NosqlFilm,
  inside: [
    'NoSQL comes in many styles, but we only care about [one].',
    'It was made popular by [DynamoDB|dynamo], and it starts with your [questions].',
    'What will your app ask? Maybe for the tasks [in one project|first], or the tasks [due today|second].',
    'Then you save your data so that each [answer] is already in one place.',
    'So there is nothing to join when you ask. The database just [reads] it.',
  ],
  open: 'It is called [single table design|single-table-design].',
  topics: [singleTableDesign],
};
