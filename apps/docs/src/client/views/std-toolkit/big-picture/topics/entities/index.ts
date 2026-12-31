import type { Box, Topic } from '../../../../shared/story/index.ts';
import { card, label, row, shape, table } from '../../shared/index.ts';
import script from './script.json' with { type: 'json' };
import voice from './voice.m4a?url';

const database = (put: Partial<Box> = {}) => [
  shape('database', [0, 52], [262, 156], {
    radius: 24,
    fill: 'inner',
    line: 'grey',
    thick: 3,
    layer: 3,
    ...put,
  }),
  label('database.name', 'Database', [0, 4], {
    size: 22,
    weight: 700,
    ink: 'ink',
  }),
];
const appWith = (y: number, put: Partial<Box> = {}) => [
  shape('app', [0, 0], [310, 284], {
    radius: 32,
    fill: 'card',
    line: 'hair',
    shadow: 1,
  }),
  label('app.name', 'Your app', [0, -112], {
    size: 22,
    weight: 700,
    ink: 'ink',
  }),
  ...database(put),
  row('milk', 'Buy milk', [0, y], [214, 54], { size: 19, layer: 6 }),
];

const tableBox = (name: string, i: number) => {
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
};
const thingBox = (name: string, i: number, put: Partial<Box> = {}) =>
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
    ...put,
  });
const NAMES = [
  ['tasks', 'Task'],
  ['projects', 'Project'],
  ['people', 'Person'],
] as const;
const described = (count: number) =>
  NAMES.flatMap(([many, one], i) =>
    i < count ? [thingBox(one, i)] : tableBox(many, i),
  );

const task = card({
  id: 'thing0',
  name: 'Task',
  at: [0, -72],
  width: 260,
  fields: ['Title', 'Done'],
  appear: { Title: 'task.title', Done: 'task.done' },
});

const middle = 72;
const working = (y: number, isChecked: boolean, put: Partial<Box> = {}) => [
  shape('code', [0, -92], [330, 92], {
    radius: 26,
    fill: 'card',
    line: 'hair',
    shadow: 1,
  }),
  label('code.name', 'Your app', [-98, -92], { size: 18, ink: 'ink' }),
  shape('toolkit', [0, 0], [330, 60], {
    text: 'std-toolkit',
    size: 18,
    weight: 680,
    radius: 26,
    inset: 24,
    fill: isChecked ? 'order' : 'user',
    ink: 'dark',
    layer: 3,
  }),
  table([0, 92], [330, 92]),
  label('table.name', 'Table', [-114, 92], { size: 18, ink: 'ink' }),
  row('saved', 'Buy milk', [middle, y], [150, 48], { layer: 6, ...put }),
];
const today = { fill: 'orderSoft', line: 'order', thick: 2.5 } as const;

export const entities: Topic = {
  id: 'entities',
  name: 'Entities',
  asks: 'What is std-toolkit?',
  script,
  voice,
  beats: [
    { on: 'is', shows: appWith(-62) },
    { on: 'is.database', shows: appWith(-62, { fill: 'user', line: 'user' }) },
    { on: 'is.saves', shows: appWith(72, { fill: 'user', line: 'user' }) },
    { on: 'is.reads', shows: appWith(-62, { fill: 'user', line: 'user' }) },
    { on: 'is.looks', shows: appWith(72, { fill: 'order', line: 'order' }) },
    {
      on: 'usual.begin',
      shows: described(0),
      into: { app: 'thing1', database: 'thing1', milk: 'thing1' },
    },
    { on: 'usual.task', shows: described(1) },
    { on: 'usual.project', shows: described(2) },
    { on: 'usual.person', shows: described(3) },
    {
      on: 'usual.entity',
      shows: NAMES.map(([, one], i) => thingBox(one, i, { fill: 'userSoft' })),
    },
    {
      on: 'task',
      shows: task,
      into: { thing1: 'thing0', thing2: 'thing0' },
    },
    { on: 'does', shows: working(-92, false), into: { thing0: 'saved' } },
    { on: 'does.checks', shows: working(0, true) },
    { on: 'does.stores', shows: working(92, false) },
    { on: 'does.finds', shows: working(92, false, today) },
    { on: 'does.gives', shows: working(-92, false, today) },
  ],
};
