import type { Box, Lesson } from '../../../../../shared/story/index.ts';
import {
  card,
  heading,
  label,
  pill,
  row,
  shape,
  table,
  TODO,
} from '../../shared/index.ts';
import script from './script.json' with { type: 'json' };
import voice from './voice.m4a?url';

const LEFT = -82;
const RIGHT = 82;
const columnY = (i: number) => -8 + i * 54;
const ASLEEP = { fill: 'inner', line: 'grey', ink: 'quiet' } as const;
const NEW = { fill: 'orderSoft', line: 'order' } as const;

const store = (put: Partial<Box> = {}) => table([0, 30], [336, 230], put);
const app = (x: number, text = 'Your app', put: Partial<Box> = {}) =>
  pill('app', text, [x, -118], 130, {
    fill: 'strong',
    ink: 'onStrong',
    ...put,
  });

const old = (put: Partial<Box> = {}) => [
  heading('version1', 'Version 1', [LEFT, -58], {
    size: 16,
    ...(put.ink && { ink: put.ink }),
  }),
  ...TODO.map(({ text, project }, i) =>
    row(`old${i}`, `${text}, ${project}`, [LEFT, columnY(i)], [148, 46], {
      size: 14,
      inset: 12,
      ...put,
    }),
  ),
];
const version2 = heading('version2', 'Version 2', [RIGHT, -58], { size: 16 });
const places = TODO.map((_, i) =>
  shape(`place${i}`, [RIGHT, columnY(i)], [148, 46], {
    radius: 14,
    fill: 'notch',
    layer: 2,
  }),
);
const part = (id: string, text: string, x: number, i: number, width: number) =>
  row(id, text, [x, columnY(i)], [width, 46], {
    size: 14,
    inset: 0,
    align: 'center',
    layer: 5,
    from: `old${i}`,
    ...NEW,
  });
const fresh = [
  version2,
  ...TODO.map(({ text }, i) => part(`title${i}`, text, RIGHT - 30, i, 86)),
  ...['Home', 'Work'].map((name, i) =>
    part(`project${i}`, name, RIGHT + 47, i, 56),
  ),
];

const before = card({
  id: 'before',
  name: 'Task',
  at: [-88, -86],
  width: 152,
  fields: ['Title', 'Done', 'Project'],
});
const project = card({
  id: 'project',
  name: 'Project',
  at: [88, 34],
  width: 152,
  fields: ['Name'],
  put: { line: 'order' },
});
const after = card({
  id: 'after',
  name: 'Task',
  at: [88, -134],
  width: 152,
  fields: ['Title', 'Done'],
  put: { line: 'order' },
});
const points = shape('points', [88, 17], [4, 34], {
  radius: 2,
  fill: 'strong',
  layer: 2,
});

const whole = row('whole', 'Buy milk, Home', [0, -62], [270, 62], {
  size: 20,
  align: 'center',
  inset: 0,
});
const half = (id: string, text: string, x: number, width: number) => [
  row(id, text, [x, 34], [width, 62], {
    size: 20,
    align: 'center',
    inset: 0,
    from: 'whole',
    ...NEW,
  }),
  label(`${id}.name`, id === 'half1' ? 'Task' : 'Project', [x, 86], {
    size: 16,
  }),
];

export const aBigChange: Lesson = {
  id: 'a-big-change',
  name: 'A big change',
  asks: 'What if I need a really big change?',
  script,
  voice,
  beats: [
    { on: 'whole', shows: [store(), app(LEFT), ...old()] },
    {
      on: 'whole.new',
      shows: [store(), app(LEFT), ...old(), version2, ...places],
    },
    {
      on: 'write',
      shows: before,
      into: { table: 'before', old0: 'before', old1: 'before', old2: 'before' },
    },
    {
      on: 'write.tasks',
      shows: [
        ...before,
        ...after.map((box) =>
          box.id === 'after' ? { ...box, from: 'before' } : box,
        ),
      ],
    },
    {
      on: 'write.projects',
      shows: [
        ...before,
        ...after,
        ...project.map((box) =>
          box.id === 'project' ? { ...box, from: 'before' } : box,
        ),
      ],
    },
    { on: 'write.points', shows: [...before, ...after, ...project, points] },
    {
      on: 'become',
      shows: [whole],
      into: { before: 'whole', after: 'whole', project: 'whole' },
    },
    {
      on: 'become.task:2',
      shows: [whole, ...half('half1', 'Buy milk', -58, 154)],
    },
    {
      on: 'become.project',
      shows: [
        whole,
        ...half('half1', 'Buy milk', -58, 154),
        ...half('half2', 'Home', 82, 106),
      ],
    },
    {
      on: 'move',
      shows: [store(), app(LEFT), ...old()],
      into: { whole: 'old0', half1: 'table', half2: 'table' },
    },
    {
      on: 'move.app',
      shows: [store(), app(LEFT, 'Stopped', { ...ASLEEP }), ...old()],
    },
    {
      on: 'move.new',
      shows: [
        store(),
        app(LEFT, 'Stopped', { ...ASLEEP }),
        ...old(),
        version2,
        ...places,
      ],
    },
    {
      on: 'move.written',
      shows: [store(), app(LEFT, 'Stopped', { ...ASLEEP }), ...old(), ...fresh],
    },
    {
      on: 'switch.old',
      shows: [
        store(),
        app(LEFT, 'Stopped', { ...ASLEEP }),
        ...old({ line: 'user', thick: 3 }),
        ...fresh,
      ],
    },
    {
      on: 'switch.every',
      shows: [store(), app(LEFT, 'Stopped', { ...ASLEEP }), ...old(), ...fresh],
    },
    {
      on: 'switch.switches',
      shows: [store(), app(RIGHT), ...old(ASLEEP), ...fresh],
    },
  ],
};
