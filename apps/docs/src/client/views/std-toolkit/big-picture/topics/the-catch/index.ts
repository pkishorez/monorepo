import type { Box, Topic } from '../../../../shared/story/index.ts';
import { card, label, row, shape, table } from '../../shared/index.ts';
import script from './script.json' with { type: 'json' };
import voice from './voice.m4a?url';

const alone = [
  ...card({
    id: 'task',
    name: 'Task',
    at: [-88, -48],
    width: 150,
    fields: ['Title'],
  }),
  ...card({
    id: 'person',
    name: 'Person',
    at: [88, -48],
    width: 150,
    fields: ['Name'],
  }),
];
const missing = (id: string, text: string, y: number, on: string) => [
  label(id, text, [0, y], { size: 22, weight: 700, ink: 'quiet', on }),
  shape(`${id}.gone`, [0, y + 1], [text.length * 11 + 16, 4], {
    radius: 2,
    fill: 'bad',
    layer: 6,
    on,
  }),
];
const none = [
  ...missing('keys', 'Foreign keys', -106, 'alone.foreign'),
  ...missing('joins', 'Joins', 106, 'alone.joins'),
];
const joined = (text: string, y: number, put: Partial<Box> = {}) => [
  row('joined', text, [0, y], [296, 62], {
    size: 20,
    line: 'user',
    thick: 3,
    ...put,
  }),
  shape('joined.who', [102, y], [68, 38], {
    radius: 19,
    fill: 'userSoft',
    text: 'Ada',
    size: 17,
    weight: 680,
    align: 'center',
    layer: 6,
  }),
];

const browser = [
  shape('browser', [0, -72], [334, 142], {
    radius: 26,
    fill: 'card',
    line: 'hair',
    shadow: 1,
  }),
  label('browser.name', 'Browser', [-114, -124]),
];
const OLD = 'Buy milk';
const NEW = 'Buy oat milk';
const server = (text: string) => [
  table([0, 82], [334, 118]),
  label('table.name', 'Your server', [-102, 42]),
  row('milk', text, [-78, 92], [144, 54]),
  row('ada', 'Ada', [78, 92], [144, 54]),
];
const copied = { fill: 'userSoft', line: 'user', thick: 2, layer: 5 } as const;
const synced = (text: string) => [
  row('milkCopy', text, [-78, -62], [144, 54], { ...copied, from: 'milk' }),
  row('adaCopy', 'Ada', [78, -62], [144, 54], { ...copied, from: 'ada' }),
];
const tanstack = label('browser.with', 'TanStack DB', [98, -124]);

export const theCatch: Topic = {
  id: 'the-catch',
  name: 'The catch',
  asks: 'What’s the catch?',
  script,
  voice,
  beats: [
    { on: 'alone', shows: alone },
    { on: 'alone.no', shows: [...alone, ...none] },
    { on: 'you', shows: alone },
    {
      on: 'you.puts',
      shows: [
        label('joined.where', 'In your code', [0, -52], { size: 17 }),
        ...joined(OLD, 0),
      ],
      into: { task: 'joined', person: 'joined' },
    },
    {
      on: 'replica',
      shows: [...browser, ...server(OLD)],
      into: { joined: 'browser' },
    },
    {
      on: 'replica.keeps',
      shows: [...browser, ...server(OLD), ...synced(OLD)],
    },
    {
      on: 'replica.keeps:2-0.4',
      shows: [...browser, ...server(NEW), ...synced(OLD)],
    },
    {
      on: 'replica.up',
      shows: [...browser, ...server(NEW), ...synced(NEW)],
    },
    {
      on: 'joins.tanstack',
      shows: [...browser, tanstack, ...server(NEW), ...synced(NEW)],
    },
    {
      on: 'joins.joins',
      shows: [
        ...browser,
        tanstack,
        ...server(NEW),
        ...joined(NEW, -62, { line: 'order', fill: 'orderSoft', layer: 5 }),
      ],
      into: { milkCopy: 'joined', adaCopy: 'joined' },
    },
  ],
};
