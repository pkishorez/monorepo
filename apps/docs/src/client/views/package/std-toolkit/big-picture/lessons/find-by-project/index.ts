import type { Box, Lesson } from '../../../../../shared/story/index.ts';
import {
  card,
  heading,
  pill,
  shape,
  table,
  taskRow,
  TODO,
} from '../../shared/index.ts';
import script from './script.json' with { type: 'json' };
import voice from './voice.m4a?url';

const PLACES = { milk: 0, ada: 2, tap: 1 } as Readonly<Record<string, number>>;
const HOME = { line: 'address', thick: 2.5, fill: 'otherSoft' } as const;
const ASLEEP = { ink: 'quiet', fill: 'inner' } as const;
const isAtHome = (project?: string) => project === 'Home';

const wide = (isPicked: boolean) => [
  table([0, 28], [320, 226]),
  heading('table.name', 'Tasks', [0, -62], { size: 17 }),
  ...TODO.flatMap((task, i) =>
    taskRow(task.id, task, [0, -14 + i * 58], 280, {
      ...(isPicked && (isAtHome(task.project) ? HOME : ASLEEP)),
    }),
  ),
];
const narrow = (isAsleep = false) => [
  table([-86, 28], [162, 226]),
  heading('table.name', 'Tasks', [-86, -62], { size: 17 }),
  ...TODO.flatMap((task, i) =>
    taskRow(task.id, task, [-86, -14 + i * 58], 144, isAsleep ? ASLEEP : {}),
  ),
];
const ask = (text: string, put: Partial<Box> = {}) =>
  pill('ask', text, [0, -122], 190, { fill: 'address', ink: 'dark', ...put });
const index = (filled: number, isAsked = false) => [
  shape('index', [86, 28], [162, 226], {
    radius: 26,
    fill: 'inner',
    line: 'address',
    thick: 3,
  }),
  heading('index.name', 'Index', [86, -62], { size: 17 }),
  ...[0, 1, 2].map((place) =>
    shape(`index.${place}`, [86, -14 + place * 58], [144, 48], {
      radius: 14,
      fill: 'notch',
      layer: 2,
    }),
  ),
  ...TODO.slice(0, filled).flatMap((task) =>
    taskRow(`${task.id}Copy`, task, [86, -14 + PLACES[task.id]! * 58], 144, {
      layer: 6,
      from: task.id,
      ...(isAsked && (isAtHome(task.project) ? HOME : ASLEEP)),
    }),
  ),
];
const task = card({
  id: 'task',
  name: 'Task',
  at: [0, -92],
  width: 230,
  fields: ['Title', 'Done', 'Project'],
});

export const findByProject: Lesson = {
  id: 'find-by-project',
  name: 'Find by project',
  asks: 'How do I find tasks by project?',
  script,
  voice,
  beats: [
    { on: 'tell', shows: wide(false) },
    { on: 'tell.look', shows: [...wide(false), ask('By project')] },
    { on: 'tell.every', shows: [...wide(true), ask('By project')] },
    {
      on: 'name',
      shows: task,
      into: { table: 'task', milk: 'task', ada: 'task', tap: 'task' },
    },
    {
      on: 'name.find',
      shows: [
        ...task,
        pill('ask', 'By project', [0, 114], 190, {
          fill: 'address',
          ink: 'dark',
          from: 'task',
        }),
      ],
    },
    {
      on: 'name.access',
      shows: [
        ...task,
        pill('ask', 'By project', [0, 114], 190, {
          fill: 'address',
          ink: 'dark',
          line: 'strong',
          thick: 3,
        }),
        heading('task.pattern', 'Access pattern', [0, -116], {
          ink: 'accent',
        }),
      ],
    },
    {
      on: 'index',
      shows: [...wide(false), ask('By project')],
      into: { task: 'table' },
    },
    {
      on: 'index.makes',
      shows: [
        ...narrow(),
        ...index(0).map((box) =>
          box.id === 'index' ? { ...box, from: 'table' } : box,
        ),
        ask('By project'),
      ],
    },
    { on: 'fill', shows: [...narrow(), ...index(0), ask('By project')] },
    { on: 'fill.goes', shows: [...narrow(), ...index(1), ask('By project')] },
    { on: 'fill.puts', shows: [...narrow(), ...index(2), ask('By project')] },
    { on: 'fill.place', shows: [...narrow(), ...index(3), ask('By project')] },
    { on: 'ask', shows: [...narrow(), ...index(3), ask('Home?')] },
    { on: 'ask.gets', shows: [...narrow(), ...index(3, true), ask('Home?')] },
    {
      on: 'ask.rest-0.6',
      shows: [...narrow(true), ...index(3, true), ask('Home?')],
    },
  ],
};
