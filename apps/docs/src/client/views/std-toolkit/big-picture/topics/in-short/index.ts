import type { Topic } from '../../../../shared/story/index.ts';
import { card, pill, row, table } from '../../shared/index.ts';
import script from './script.json' with { type: 'json' };
import voice from './voice.m4a?url';

const FIELDS = ['Title', 'Done', 'Due date', 'Owner'];
const task = (fields: number) =>
  card({
    id: 'task',
    name: 'Task',
    at: [0, -28 - fields * 19],
    width: 260,
    fields: FIELDS.slice(0, fields),
  });
const agents = [-116, 0, 116].map((x, i) =>
  pill(`agent${i}`, 'Agent', [x, -112], 104, {
    fill: 'strong',
    ink: 'onStrong',
  }),
);
const PROMISES = [
  ['Migrates its data', 'looks.old'],
  ['Re-indexes itself', 'looks.new:2'],
  ['Refuses mistakes', 'looks.change'],
] as const;
const store = (y: number, isSafe = false) => [
  table([0, y], [330, 212], isSafe ? { line: 'order', thick: 5 } : {}),
  ...PROMISES.map(([text, on], i) =>
    row(`promise${i}`, text, [0, y + (i - 1) * 64], [294, 54], {
      size: 19,
      align: 'center',
      inset: 0,
      fill: 'orderSoft',
      line: 'order',
      on,
    }),
  ),
];

export const inShort: Topic = {
  id: 'in-short',
  name: 'In short',
  asks: 'Why would I use it?',
  script,
  voice,
  beats: [
    { on: 'say', shows: task(2) },
    { on: 'say.change', shows: task(3) },
    { on: 'say.add', shows: task(4) },
    { on: 'looks', shows: store(0), into: { task: 'table' } },
    { on: 'agents.agents', shows: [...store(36), ...agents] },
    { on: 'agents.safe-0.2', shows: [...store(36, true), ...agents] },
  ],
};
