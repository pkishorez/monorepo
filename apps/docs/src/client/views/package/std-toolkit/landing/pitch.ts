import {
  BlocksIcon,
  MonitorSmartphoneIcon,
  ShieldCheckIcon,
  TagsIcon,
} from 'lucide-react';
import type { Pitch } from '../../../shared/landing/index.ts';
import { AgentScene } from './agent-scene.tsx';
import { DatabaseScene } from './database-scene.tsx';
import { QuestionScene } from './question-scene.tsx';
import { ShapeScene } from './shape-scene.tsx';

export const stdToolkitPitch: Pitch = {
  title: 'Write your data layer once.',
  says: 'One way to save, find and change your data. The same code runs on DynamoDB, on SQLite, and in the browser.',
  install: 'pnpm add @kestack/std-toolkit effect',
  Scene: DatabaseScene,
  claims: [
    {
      title: 'Change the shape. Keep every row.',
      says: 'Need a new field? Add a version. Rows you saved a year ago take the new shape as your app reads them.',
      colour: 'honey',
      Scene: ShapeScene,
    },
    {
      title: 'Ask it something new.',
      says: 'Say what your app will ask, and the keys are built for you. Add a question later, and it finds the rows you already have.',
      colour: 'ice',
      Scene: QuestionScene,
    },
    {
      title: 'Let agents write the code.',
      says: 'One test remembers every shape you shipped. A change that would break old rows fails it, and says why.',
      colour: 'leaf',
      Scene: AgentScene,
    },
  ],
  extras: [
    {
      title: 'All or nothing',
      says: 'Save changes to many things as one. They all happen, or none do.',
      Icon: BlocksIcon,
    },
    {
      title: 'Checked both ways',
      says: 'Every row is checked when you save it, and again when you read it.',
      Icon: ShieldCheckIcon,
    },
    {
      title: 'Errors with names',
      says: 'It is built on Effect, so your types say what can go wrong.',
      Icon: TagsIcon,
    },
    {
      title: 'Fresh in the browser',
      says: 'With replica-toolkit, the browser keeps its own copy, and you join it there.',
      Icon: MonitorSmartphoneIcon,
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
