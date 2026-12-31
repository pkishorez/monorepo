import type { Script, Topic } from '../../../../shared/story/index.ts';
import { card, label, shape } from '../../shared/index.ts';
import told from './script.json' with { type: 'json' };
import voice from './voice.m4a?url';

const THINGS = ['Task', 'Project', 'Person'];
const app = [
  shape('app', [0, 0], [270, 240], {
    radius: 28,
    fill: 'card',
    line: 'hair',
    shadow: 1,
  }),
  label('app.name', 'Your app', [0, -72], {
    size: 24,
    weight: 700,
    ink: 'ink',
  }),
];
const side = shape('side', [0, 42], [234, 116], {
  text: 'Database',
  size: 26,
  weight: 720,
  align: 'center',
  fill: 'inner',
  layer: 3,
});
const sqlTables = ['tasks', 'projects', 'people'].flatMap((name, i) => {
  const y = (i - 1) * 92;
  return [
    shape(`thing${i}`, [0, y], [300, 72], {
      radius: 4,
      fill: 'inner',
      line: 'grey',
      thick: 2,
      text: name,
      size: 20,
      weight: 640,
      inset: 16,
    }),
    ...[30, 90].map((x) =>
      shape(`thing${i}.${x}`, [x, y], [2, 72], {
        radius: 0,
        fill: 'grey',
        layer: 3,
      }),
    ),
  ];
});
const things = THINGS.map((name, i) =>
  shape(`thing${i}`, [0, (i - 1) * 92], [260, 72], {
    radius: 24,
    fill: 'card',
    line: 'user',
    thick: 3,
    shadow: 1,
    text: name,
    size: 26,
    weight: 720,
    align: 'center',
    layer: i ? 2 : 3,
  }),
);
const task = card({
  id: 'thing0',
  name: 'Task',
  at: [0, -72],
  width: 260,
  fields: ['Title', 'Done'],
  appear: { Title: 'need.title', Done: 'need.done' },
});

export const entities: Topic = {
  id: 'entities',
  name: 'Entities',
  script: told as unknown as Script,
  voice,
  beats: [
    {
      on: 'what.end',
      says: 'The database side of your app.',
      shows: [...app, side],
    },
    {
      on: 'idea.database',
      shows: [...app, { ...side, fill: 'user', ink: 'dark' }],
    },
    {
      on: 'idea.in',
      says: 'In SQL, you start with tables.',
      shows: sqlTables,
      into: { app: 'thing1', side: 'thing1' },
    },
    {
      on: 'idea.here',
      says: 'Here, you start with entities.',
      tints: { entities: 'accent' },
      shows: things,
    },
    {
      on: 'need',
      says: 'A task needs a title, and whether it’s done.',
      shows: task,
      into: { thing1: 'thing0', thing2: 'thing0' },
    },
    {
      on: 'need.thats',
      says: 'That’s all you need today, so that’s all you write.',
      tints: { today: 'accent' },
    },
  ],
};
