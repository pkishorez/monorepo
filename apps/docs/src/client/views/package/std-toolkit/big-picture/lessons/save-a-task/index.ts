import type { Box, Lesson } from '../../../../../shared/story/index.ts';
import {
  card,
  heading,
  label,
  row,
  shape,
  table,
  todoList,
} from '../../shared/index.ts';
import script from './script.json' with { type: 'json' };
import voice from './voice.m4a?url';

const app = (y: number) => [
  shape('app', [0, 0], [310, 268], {
    radius: 32,
    fill: 'card',
    line: 'hair',
    shadow: 1,
  }),
  heading('app.name', 'Your app', [0, -98], { size: 22 }),
  shape('data', [0, 52], [262, 136], {
    radius: 24,
    fill: 'user',
    layer: 3,
  }),
  label('data.name', 'std-toolkit', [0, 6], {
    size: 18,
    weight: 700,
    ink: 'dark',
  }),
  row('milk', 'Buy milk', [0, y], [214, 52], { size: 19, layer: 6 }),
];

const task = (appear: Readonly<Record<string, string>> = {}) =>
  card({
    id: 'task',
    name: 'Task',
    at: [0, -72],
    width: 240,
    fields: ['Title', 'Done'],
    appear,
  });
const code = [
  shape('code', [0, 0], [320, 262], {
    radius: 30,
    fill: 'inner',
    line: 'hair',
    layer: 1,
  }),
  label('code.name', 'Your code', [0, -104], { size: 17 }),
];
const called = heading('task.entity', 'Entity', [0, 100], { ink: 'accent' });

const kinds = (count: number, isKept: boolean) =>
  ['Task', 'Project', 'Person'].slice(0, count).map((name, i) =>
    shape(
      i ? `kind${i}` : 'task',
      [0, isKept ? -34 + i * 62 : -122],
      [236, 50],
      {
        radius: 16,
        fill: i ? 'inner' : 'card',
        line: i ? 'grey' : 'user',
        thick: i ? 2 : 3,
        ink: i ? 'quiet' : 'ink',
        text: name,
        size: 19,
        weight: 700,
        align: 'center',
        layer: 5,
        ...(i > 0 && { late: 0.3 + i * 0.4 }),
      },
    ),
  );
const store = [
  table([0, 20], [310, 226]),
  heading('table.name', 'Table', [0, -72], { size: 18 }),
];

const small = [
  table([0, 34], [250, 120]),
  heading('table.name', 'Table', [0, 0], { size: 18 }),
  shape('task', [0, 50], [200, 46], {
    radius: 16,
    fill: 'card',
    line: 'user',
    thick: 3,
    text: 'Task',
    size: 18,
    weight: 700,
    align: 'center',
    layer: 5,
  }),
];
const file = [
  shape('file', [0, 12], [310, 224], {
    radius: 32,
    fill: 'orderSoft',
    line: 'order',
    thick: 3,
    layer: 1,
  }),
  heading('file.name', 'SQLite', [0, -66], { size: 22 }),
];

const working = (y: number, isChecked: boolean) => [
  shape('code', [0, -92], [320, 92], {
    radius: 26,
    fill: 'card',
    line: 'hair',
    shadow: 1,
  }),
  heading('code.name', 'Your app', [-96, -92], { size: 17 }),
  shape('toolkit', [0, 0], [320, 60], {
    text: 'std-toolkit',
    size: 18,
    weight: 680,
    radius: 26,
    inset: 22,
    fill: isChecked ? 'order' : 'user',
    ink: 'dark',
    layer: 3,
  }),
  table([0, 92], [320, 92]),
  heading('table.name', 'Table', [-110, 92], { size: 17 }),
  row('milk', 'Buy milk', [72, y], [146, 48], { layer: 6 }),
];
const into = (goal: string, ...gone: readonly string[]) =>
  Object.fromEntries(gone.map((id) => [id, goal]));
const boxes = (...parts: readonly (readonly Box[])[]) => parts.flat();

export const saveATask: Lesson = {
  id: 'save-a-task',
  name: 'Save a task',
  asks: 'What is std-toolkit?',
  script,
  voice,
  beats: [
    { on: 'looks', shows: app(-44) },
    { on: 'looks.data', shows: app(68) },
    { on: 'looks.list', shows: todoList(false), into: into('app', 'data') },
    {
      on: 'task.task',
      shows: task({ Title: 'task.title', Done: 'task.done' }),
      into: into('task', 'app', 'milk', 'ada', 'tap'),
    },
    { on: 'task.code', shows: boxes(code, task()) },
    { on: 'task.entity', shows: [...code, ...task(), called] },
    {
      on: 'table',
      shows: kinds(1, false),
      into: into('task', 'code'),
    },
    { on: 'table.table', shows: boxes(store, kinds(1, true)) },
    { on: 'table.whatever', shows: boxes(store, kinds(3, true)) },
    { on: 'sqlite', shows: small, into: into('table', 'kind1', 'kind2') },
    { on: 'sqlite.sqlite', shows: boxes(file, small) },
    {
      on: 'sqlite.file',
      shows: [
        ...file,
        ...small,
        label('file.where', 'A file on your computer', [0, 108], {
          size: 16,
        }),
      ],
    },
    { on: 'save', shows: working(-92, false), into: into('table', 'file') },
    { on: 'save.save', shows: working(92, false) },
    { on: 'save.read', shows: working(-92, false) },
    { on: 'save.checks', shows: working(0, true) },
    { on: 'save.in', shows: working(92, false) },
    { on: 'save.again', shows: working(0, true) },
    { on: 'save.out', shows: working(-92, false) },
  ],
};
