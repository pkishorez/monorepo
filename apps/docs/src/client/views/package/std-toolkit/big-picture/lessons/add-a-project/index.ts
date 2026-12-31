import type { Box, Lesson } from '../../../../../shared/story/index.ts';
import {
  card,
  heading,
  label,
  shape,
  table,
  taskRow,
  TODO,
} from '../../shared/index.ts';
import script from './script.json' with { type: 'json' };
import voice from './voice.m4a?url';

const FIELDS = ['Title', 'Done'];
const version1 = (x: number) =>
  card({
    id: 'one',
    name: 'Task',
    at: [x, -90],
    width: 160,
    fields: FIELDS,
    room: 3,
    version: 'v1',
  });
const version2 = card({
  id: 'two',
  name: 'Task',
  at: [86, -90],
  width: 160,
  fields: [...FIELDS, 'Project'],
  version: 'v2',
  isNew: true,
  appear: { Project: 'two.project' },
  put: { layer: 2 },
}).map((box) => (box.id === 'two' ? { ...box, from: 'one' } : box));

const MILK = { text: 'Buy milk' };
const INBOX = { ...MILK, project: 'Inbox' };
const milk = (
  id: string,
  y: number,
  isNew: boolean,
  put: Partial<Box> = {},
): Box[] => [
  ...taskRow(id, isNew ? INBOX : MILK, [-18, y], 250, {
    layer: id === 'copy' ? 6 : 3,
    ...(isNew && { fill: 'orderSoft', line: 'order', thick: 2.5 }),
    ...put,
  }),
  label(`${id}.version`, isNew ? 'v2' : 'v1', [132, y], {
    size: 16,
    weight: 700,
    ink: isNew ? 'green' : 'quiet',
    layer: 8,
  }),
];

const app = (version: string) => [
  shape('app', [0, -100], [330, 78], {
    radius: 26,
    fill: 'card',
    line: 'hair',
    shadow: 1,
  }),
  heading('app.name', 'Your app', [0, -100]),
  label('app.version', version, [132, -100], {
    size: 16,
    weight: 700,
    ink: version === 'v2' ? 'green' : 'quiet',
  }),
];
const saved = (put: Partial<Box> = {}) => [
  table([0, 52], [330, 204], put),
  heading('table.name', 'Table', [0, -28], { size: 17 }),
  ...TODO.flatMap(({ id, text }, i) => [
    ...taskRow(id, { text }, [-18, 12 + i * 54], 250),
    label(`${id}.version`, 'v1', [132, 12 + i * 54], {
      size: 16,
      weight: 700,
    }),
  ]),
];
const reading = [
  shape('app', [0, -98], [330, 92], {
    radius: 26,
    fill: 'card',
    line: 'hair',
    shadow: 1,
  }),
  label('app.name', 'Your app', [0, -130], { size: 15 }),
  table([0, 98], [330, 92]),
  label('table.name', 'Table', [0, 66], { size: 15 }),
];

export const addAProject: Lesson = {
  id: 'add-a-project',
  name: 'Add a project',
  asks: 'How do I add something to a task?',
  script,
  voice,
  beats: [
    { on: 'add', shows: version1(0) },
    {
      on: 'add.tasks',
      shows: TODO.flatMap(({ id, text }, i) =>
        taskRow(id, { text }, [0, -62 + i * 62], 280),
      ),
      into: { one: 'ada' },
    },
    {
      on: 'add.project',
      shows: TODO.flatMap(({ id, text, project }, i) =>
        taskRow(
          id,
          { text, ...(project && { project }) },
          [0, -62 + i * 62],
          280,
        ),
      ),
    },
    {
      on: 'two',
      shows: version1(-86),
      into: { milk: 'one', ada: 'one', tap: 'one' },
    },
    { on: 'two.two', shows: [...version1(-86), ...version2] },
    {
      on: 'gets',
      shows: milk('old', -60, false),
      into: { one: 'old', two: 'old' },
    },
    {
      on: 'gets.without',
      shows: [
        ...milk('old', -60, false),
        label('none', 'No project', [40, -60], { size: 15, layer: 6 }),
      ],
    },
    {
      on: 'gets.inbox-0.3',
      shows: [
        ...milk('old', -60, false),
        ...milk('copy', 60, true, { from: 'old' }),
      ],
      into: { none: 'copy' },
    },
    {
      on: 'ship',
      shows: [...app('v1'), ...saved()],
      into: { old: 'milk', copy: 'milk' },
    },
    { on: 'ship.deploy', shows: [...app('v2'), ...saved()] },
    { on: 'ship.touched', shows: [...app('v2'), ...saved({ line: 'order' })] },
    {
      on: 'read',
      shows: [...reading, ...milk('milk', 106, false)],
      into: { ada: 'table', tap: 'table' },
    },
    {
      on: 'read.way',
      shows: [
        ...reading,
        ...milk('milk', 106, false),
        ...milk('copy', 0, false, { from: 'milk' }),
      ],
    },
    {
      on: 'read.turns',
      shows: [
        ...reading,
        ...milk('milk', 106, false),
        ...milk('copy', 0, true),
      ],
    },
    {
      on: 'read.two:1+0.5',
      shows: [
        ...reading,
        ...milk('milk', 106, false),
        ...milk('copy', -90, true),
      ],
    },
    {
      on: 'read.again',
      shows: [
        ...reading,
        ...milk('milk', 106, true),
        ...milk('copy', -90, true),
      ],
    },
  ],
};
