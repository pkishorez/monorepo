import type { Script, Topic } from '../../../../shared/story/index.ts';
import { card, label, row, shape, table } from '../../shared/index.ts';
import told from './script.json' with { type: 'json' };
import voice from './voice.m4a?url';

const FIELDS = ['Title', 'Done'];
const first = card({
  id: 'one',
  name: 'Task',
  at: [-86, -90],
  width: 160,
  fields: FIELDS,
  room: 3,
  version: 'v1',
});
const second = card({
  id: 'two',
  name: 'Task',
  at: [86, -90],
  width: 160,
  fields: [...FIELDS, 'Due date'],
  version: 'v2',
  isNew: true,
  put: { layer: 2 },
});
const app = [
  shape('app', [0, -80], [330, 118], {
    radius: 26,
    fill: 'card',
    line: 'hair',
    shadow: 1,
  }),
  label('app.name', 'Your app', [-112, -118]),
];
const stored = [
  table([0, 80], [330, 118]),
  label('table.name', 'Table', [-121, 42]),
  row('old', 'Buy milk', [0, 90], [290, 54]),
  label('old.version', 'v1', [114, 90], { weight: 700 }),
];
const today = [
  row('now', 'Buy milk', [0, -70], [290, 54], {
    fill: 'orderSoft',
    line: 'order',
    thick: 2.5,
    layer: 5,
  }),
  label('now.due', 'No due date', [36, -70], { layer: 6 }),
  label('now.version', 'v2', [114, -70], {
    weight: 700,
    ink: 'green',
    layer: 6,
  }),
];

export const changes: Topic = {
  id: 'changes',
  name: 'Changes',
  script: told as unknown as Script,
  voice,
  beats: [
    {
      on: 'more.end',
      says: 'You add it.',
      shows: card({
        id: 'one',
        name: 'Task',
        at: [0, -90],
        width: 210,
        fields: FIELDS,
        room: 3,
        version: 'v1',
      }),
    },
    {
      on: 'add.a',
      says: 'A due date, say.',
      shows: [
        ...first,
        ...second.map((box) =>
          box.id === 'two' ? { ...box, from: 'one' } : box,
        ),
      ],
    },
    {
      on: 'add.the',
      says: 'The entity keeps every version it ever had.',
      tints: { every: 'accent', version: 'accent' },
    },
    {
      on: 'read',
      says: 'So an old task becomes today’s task when it’s read.',
      shows: [...app, ...stored],
      into: { one: 'table', two: 'app' },
    },
    {
      on: 'read.becomes',
      shows: [
        ...app,
        ...stored,
        ...today.map((box) =>
          box.id === 'now' ? { ...box, from: 'old' } : box,
        ),
      ],
    },
    {
      on: 'read.the',
      says: 'The data migrates itself.',
      tints: { itself: 'green' },
      shows: [...app, ...stored, ...today],
    },
  ],
};
