import type { Box, Script, Topic } from '../../../../shared/story/index.ts';
import { card, label, row, shape, table } from '../../shared/index.ts';
import told from './script.json' with { type: 'json' };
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
const joined = (y: number, put: Partial<Box> = {}) => [
  row('joined', 'Buy milk', [0, y], [296, 62], {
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
const server = [
  table([0, 82], [334, 118]),
  label('table.name', 'Your server', [-102, 42]),
  row('milk', 'Buy milk', [-78, 92], [144, 54]),
  row('ada', 'Ada', [78, 92], [144, 54]),
];
const synced = [
  row('milkCopy', 'Buy milk', [-78, -62], [144, 54], {
    fill: 'userSoft',
    line: 'user',
    thick: 2,
    from: 'milk',
    layer: 5,
  }),
  row('adaCopy', 'Ada', [78, -62], [144, 54], {
    fill: 'userSoft',
    line: 'user',
    thick: 2,
    from: 'ada',
    layer: 5,
  }),
];

export const theCatch: Topic = {
  id: 'the-catch',
  name: 'The catch',
  script: told as unknown as Script,
  voice,
  beats: [
    {
      on: 'catch.end',
      says: 'There is. Every entity stands alone.',
      tints: { alone: 'accent' },
      shows: alone,
    },
    {
      on: 'alone.no',
      says: 'No foreign keys, and no joins.',
      shows: [...alone, ...none],
    },
    {
      on: 'alone.you',
      says: 'You join them yourself.',
      shows: [
        label('joined.where', 'In your code', [0, -52], { size: 17 }),
        ...joined(0),
      ],
      into: { task: 'joined', person: 'joined' },
    },
    {
      on: 'replica',
      says: 'Or, let the browser do it.',
      shows: [...browser, ...server],
      into: { joined: 'browser' },
    },
    {
      on: 'replica.replica',
      says: 'replica-toolkit syncs your entities to the front end,',
      tints: { replicatoolkit: 'accent' },
    },
    {
      on: 'replica.syncs',
      shows: [...browser, ...server, ...synced],
    },
    {
      on: 'replica.and',
      says: 'and joins them there, with TanStack DB.',
      tints: { joins: 'green' },
    },
    {
      on: 'replica.joins',
      shows: [
        ...browser,
        label('browser.with', 'TanStack DB', [98, -124], { on: 'replica.tan' }),
        ...server,
        ...joined(-62, {
          line: 'order',
          fill: 'orderSoft',
          layer: 5,
        }),
      ],
      into: { milkCopy: 'joined', adaCopy: 'joined' },
    },
  ],
};
