import type { Box, Topic } from '../../../../shared/story/index.ts';
import { card, label, pill, row, shape, table } from '../../shared/index.ts';
import script from './script.json' with { type: 'json' };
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

const taskRow = (
  id: string,
  y: number,
  { isNew, put = {} }: { isNew: boolean; put?: Partial<Box> },
) => [
  row(id, 'Buy milk', [0, y], [290, 52], {
    layer: id === 'now' ? 5 : 3,
    ...(isNew && { fill: 'orderSoft', line: 'order', thick: 2.5 }),
    ...put,
  }),
  ...(isNew ? [label(`${id}.due`, 'No due date', [36, y], { layer: 6 })] : []),
  label(`${id}.version`, isNew ? 'v2' : 'v1', [118, y], {
    weight: 700,
    ink: isNew ? 'green' : 'quiet',
    layer: 6,
  }),
];
const old = taskRow('old', -76, { isNew: false });
const places = [
  shape('app', [0, -90], [330, 108], {
    radius: 26,
    fill: 'card',
    line: 'hair',
    shadow: 1,
  }),
  label('app.name', 'Your app', [-112, -126]),
  table([0, 90], [330, 108]),
  label('table.name', 'Table', [-121, 54]),
];
const stored = [...places, ...taskRow('old', 100, { isNew: false })];

export const changes: Topic = {
  id: 'changes',
  name: 'Changes',
  asks: 'What if a task needs more later?',
  script,
  voice,
  beats: [
    {
      on: 'more',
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
      on: 'more.version',
      shows: [
        ...first,
        ...second.map((box) =>
          box.id === 'two' ? { ...box, from: 'one' } : box,
        ),
      ],
    },
    { on: 'step', shows: old, into: { one: 'old', two: 'old' } },
    {
      on: 'step.becomes',
      shows: [
        ...old,
        ...taskRow('now', 76, { isNew: true, put: { from: 'old' } }).map(
          (box) => (box.id === 'now.due' ? { ...box, on: 'step.no' } : box),
        ),
      ],
    },
    {
      on: 'step.one',
      shows: [
        ...old,
        pill('step', 'One small step', [0, 0], 176, {
          fill: 'user',
          ink: 'dark',
        }),
        ...taskRow('now', 76, { isNew: true }),
      ],
    },
    { on: 'read', shows: stored, into: { now: 'app', step: 'app' } },
    {
      on: 'read.reads',
      shows: [
        ...stored,
        ...taskRow('now', 0, { isNew: false, put: { from: 'old' } }),
      ],
    },
    {
      on: 'read.takes',
      shows: [...stored, ...taskRow('now', 0, { isNew: true })],
    },
    {
      on: 'read.hands',
      shows: [...stored, ...taskRow('now', -80, { isNew: true })],
    },
    {
      on: 'same.stored',
      shows: [
        ...places,
        ...taskRow('old', 100, {
          isNew: false,
          put: { line: 'grey', thick: 3 },
        }),
        ...taskRow('now', -80, { isNew: true }),
      ],
    },
    {
      on: 'same.saves',
      shows: [
        ...places,
        ...taskRow('old', 100, { isNew: true }),
        ...taskRow('now', -80, { isNew: true }),
      ],
    },
  ],
};
