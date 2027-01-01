import type { Pitch } from '../landing/index.ts';
import { agentReady } from './big-picture/topics/agent-ready/index.ts';
import { topics } from './big-picture/topics/index.ts';
import { implicit } from './big-picture/topics/pain-points/migrations/implicit/index.ts';
import { keyedEntity } from './big-picture/topics/single-table-design/entities/keyed-entity/index.ts';
import { secondaryIndex } from './big-picture/topics/single-table-design/table/secondary-index/index.ts';

export const stdToolkitPitch: Pitch = {
  title: 'Your app’s data, looked after.',
  says: 'Describe your data once. Keep it in DynamoDB, SQLite or IndexedDB, and change it safely later.',
  install: 'pnpm add @kestack/std-toolkit effect',
  picture: { topic: topics, until: 'idb' },
  gains: [
    {
      title: 'Say what you keep',
      says: 'A schema for what a task holds, and an access pattern for each way you find it.',
      picture: { topic: keyedEntity, until: 'fills' },
    },
    {
      title: 'Ask something new',
      says: 'Add an index, and the same rows are in new groups. Your data stays as it is.',
      picture: { topic: secondaryIndex, until: 'found' },
    },
    {
      title: 'Change your mind',
      says: 'Add a new version. An old row takes its new shape when you read it.',
      picture: { topic: implicit, until: 'shape' },
    },
    {
      title: 'Let agents help',
      says: 'If one edits a version you already shipped, the test fails, and nothing ships.',
      picture: { topic: agentReady, until: 'fails' },
    },
  ],
  goodFor: [
    'Apps with many small reads and writes',
    'Apps that keep a copy in the browser',
    'Code that agents help you write',
  ],
  notFor: [
    'Reports over all your data',
    'Joins inside the database',
    'Foreign keys the database checks',
  ],
};
