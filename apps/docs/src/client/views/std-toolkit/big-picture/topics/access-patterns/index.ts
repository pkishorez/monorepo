import type { Box, Topic } from '../../../../shared/story/index.ts';
import { label, pill, row, shape, table } from '../../shared/index.ts';
import script from './script.json' with { type: 'json' };
import voice from './voice.m4a?url';

const TASKS = [
  { id: 'milk', text: 'Buy milk', day: 'Fri', place: 2 },
  { id: 'ada', text: 'Call Ada', day: 'Mon', place: 0 },
  { id: 'rent', text: 'Pay rent', day: 'Wed', place: 1 },
];
type Task = (typeof TASKS)[number];

const taskRow = (
  id: string,
  { text, day }: Task,
  [x, y]: readonly [x: number, y: number],
  width: number,
  put: Partial<Box> = {},
) => [
  row(id, text, [x, y], [width, 50], { size: 16, inset: 12, ...put }),
  shape(`${id}.day`, [x + width / 2 - 30, y], [46, 30], {
    radius: 15,
    fill: put.fill ? 'address' : 'inner',
    ink: put.fill ? 'dark' : 'ink',
    text: day,
    size: 14,
    weight: 680,
    align: 'center',
    layer: put.layer ? put.layer + 1 : 4,
  }),
];

const ask = (id: string, text: string, x: number, put: Partial<Box> = {}) =>
  pill(id, text, [x, -118], 150, { fill: 'address', ink: 'dark', ...put });
const byDate = (put: Partial<Box> = {}) => ask('date', 'By due date', 86, put);

const wide = [
  table([0, 28], [330, 226]),
  label('table.name', 'Tasks', [0, -62], { size: 16 }),
  ...TASKS.flatMap((task, i) => taskRow(task.id, task, [0, -14 + i * 58], 296)),
];
const narrow = (put: Partial<Box> = {}) => [
  table([-86, 28], [160, 226], put),
  label('table.name', 'Tasks', [-86, -62], { size: 16 }),
  ...TASKS.flatMap((task, i) =>
    taskRow(task.id, task, [-86, -14 + i * 58], 140),
  ),
];
const index = (filled: number, put: Partial<Box> = {}) => [
  shape('index', [86, 28], [160, 226], {
    radius: 26,
    fill: 'inner',
    line: 'address',
    thick: 3,
    ...put,
  }),
  label('index.name', 'Index', [86, -62], {
    size: 16,
    ink: put.fill ? 'dark' : 'ink',
    on: 'quick.index',
  }),
  ...TASKS.map(({ place }) =>
    shape(`index.${place}`, [86, -14 + place * 58], [140, 50], {
      radius: 14,
      fill: 'notch',
      layer: 3,
    }),
  ),
  ...TASKS.slice(0, filled).flatMap((task) =>
    taskRow(`${task.id}Copy`, task, [86, -14 + task.place * 58], 140, {
      fill: 'otherSoft',
      line: 'address',
      layer: 5,
      from: task.id,
    }),
  ),
];

export const accessPatterns: Topic = {
  id: 'access-patterns',
  name: 'Access patterns',
  asks: 'What if I need a new access pattern?',
  script,
  voice,
  beats: [
    { on: 'need', shows: wide },
    {
      on: 'need.project',
      shows: [...wide, ask('project', 'By project', -86)],
    },
    {
      on: 'need.due',
      shows: [...wide, ask('project', 'By project', -86), byDate()],
    },
    { on: 'quick', shows: [...narrow(), byDate()] },
    {
      on: 'quick.second',
      shows: [
        ...narrow(),
        ...index(0).map((box) =>
          box.id === 'index' ? { ...box, from: 'table' } : box,
        ),
        byDate(),
      ],
    },
    {
      on: 'deploy.notices',
      shows: [...narrow(), ...index(0), byDate({ line: 'strong', thick: 3 })],
    },
    { on: 'deploy.goes', shows: [...narrow(), ...index(1), byDate()] },
    { on: 'deploy.rows', shows: [...narrow(), ...index(2), byDate()] },
    { on: 'deploy.puts', shows: [...narrow(), ...index(3), byDate()] },
    {
      on: 'after',
      shows: [...narrow({ line: 'order' }), ...index(3), byDate()],
    },
    {
      on: 'after.finding',
      shows: [...narrow(), ...index(3, { fill: 'address' }), byDate()],
    },
  ],
};
