import type { Topic } from '../../../../shared/big-picture/index.ts';
import { singleTableDesign } from './single-table-design/index.ts';
import { painPoints } from './pain-points/index.ts';
import { agentReady } from './agent-ready/index.ts';
import { StdToolkitFilm } from './film.tsx';

export const topics: Topic = {
  name: 'std-toolkit',
  colour: 'stone',
  film: StdToolkitFilm,
  inside: [
    'std-toolkit is one way for your app to [talk] to its [database].',
    'You [describe] your data once. Then you [save] it, [find] it, and [change] it, always in the same way.',
    'The database can be [DynamoDB|dynamo], [SQLite|sqlite], or [IndexedDB|idb] in the browser. Your code stays the [same].',
    'And its name says what it is based on: [single table design|std].',
  ],
  open: 'So, what is [single table design|single-table-design]?',
  topics: [singleTableDesign, painPoints, agentReady],
};
