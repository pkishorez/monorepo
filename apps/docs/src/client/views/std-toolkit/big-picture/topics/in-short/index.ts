import type { Script, Topic } from '../../../../shared/story/index.ts';
import { card, pill, row, table } from '../../shared/index.ts';
import told from './script.json' with { type: 'json' };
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
const promises = [
  ['Migrates its data', 'rest.table'],
  ['Re-indexes itself', 'rest.looks'],
  ['Refuses mistakes', 'rest.itself'],
] as const;

export const inShort: Topic = {
  id: 'in-short',
  name: 'In short',
  script: told as unknown as Script,
  voice,
  beats: [
    { on: 'short.end', says: 'Say what your app needs,', shows: task(2) },
    {
      on: 'say.and',
      says: 'and change your mind whenever you like.',
      tints: { whenever: 'accent' },
    },
    { on: 'say.mind', shows: task(3) },
    { on: 'say.whenever+0.3', shows: task(4) },
    {
      on: 'rest',
      says: 'Your agents can move fast,',
      shows: [table([0, 36], [330, 212]), ...agents],
      into: { task: 'table' },
    },
    {
      on: 'rest.because',
      says: 'because the table looks after itself.',
      tints: { itself: 'green' },
      shows: [
        { ...table([0, 36], [330, 212]), line: 'order' },
        ...agents,
        ...promises.map(([text, on], i) =>
          row(`promise${i}`, text, [0, -28 + i * 64], [294, 54], {
            size: 19,
            align: 'center',
            inset: 0,
            fill: 'orderSoft',
            line: 'order',
            on,
          }),
        ),
      ],
    },
  ],
};
