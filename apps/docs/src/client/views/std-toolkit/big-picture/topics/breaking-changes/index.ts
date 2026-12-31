import type { Box, Script, Topic } from '../../../../shared/story/index.ts';
import { card, label, pill, row, table } from '../../shared/index.ts';
import told from './script.json' with { type: 'json' };
import voice from './voice.m4a?url';

const LEFT = -82;
const RIGHT = 82;
const ROWS = [
  ['Buy milk', 'Fri'],
  ['Call Ada', 'Mon'],
  ['Pay rent', 'Wed'],
] as const;

const before = card({
  id: 'before',
  name: 'Task',
  at: [-86, -136],
  width: 156,
  fields: ['Title', 'Due date'],
});
const after = [
  ...card({
    id: 'after',
    name: 'Task',
    at: [86, -136],
    width: 156,
    fields: ['Title'],
    isNew: true,
  }),
  ...card({
    id: 'extra',
    name: 'Reminder',
    at: [86, -26],
    width: 156,
    fields: ['Due date'],
    isNew: true,
  }),
];
const said = (boxes: readonly Box[], on: string) =>
  boxes.map((box) => ({ ...box, on }));
const whole = row('whole', 'Buy milk, Fri', [-86, 106], [156, 44], {
  align: 'center',
  size: 16,
  inset: 0,
});
const halves = [
  row('half1', 'Buy milk', [55, 106], [94, 44], {
    align: 'center',
    size: 16,
    inset: 0,
    fill: 'orderSoft',
    line: 'order',
    from: 'whole',
  }),
  row('half2', 'Fri', [138, 106], [56, 44], {
    align: 'center',
    size: 16,
    inset: 0,
    fill: 'orderSoft',
    line: 'order',
    from: 'whole',
  }),
];

const store = table([0, 30], [336, 230]);
const app = (x: number) =>
  pill('app', 'Your app', [x, -118], 120, { fill: 'strong', ink: 'onStrong' });
const columnY = (i: number) => -8 + i * 54;

const heading = (version: number, x: number, isAsleep: boolean) =>
  label(
    `version${version}`,
    isAsleep ? `v${version}, asleep` : `Version ${version}`,
    [x, -58],
    { size: 16, ink: isAsleep ? 'quiet' : 'ink' },
  );

const asleep = {
  fill: 'inner',
  line: 'grey',
  ink: 'quiet',
} as const;

const firstVersion = (isAsleep: boolean) => [
  heading(1, LEFT, isAsleep),
  ...ROWS.map(([title, day], i) =>
    row(`old${i}`, `${title}, ${day}`, [LEFT, columnY(i)], [148, 46], {
      size: 15,
      inset: 14,
      ...(isAsleep && asleep),
    }),
  ),
];

const secondVersion = (x: number, isAsleep: boolean) => [
  heading(2, x, isAsleep),
  ...ROWS.flatMap(([title, day], i) =>
    (
      [
        ['title', title, x - 28, 92],
        ['day', day, x + 48, 52],
      ] as const
    ).map(([part, text, at, width]) =>
      row(`${part}${i}`, text, [at, columnY(i)], [width, 46], {
        size: 15,
        inset: 0,
        align: 'center',
        fill: 'orderSoft',
        line: 'order',
        ...(isAsleep && asleep),
      }),
    ),
  ),
];

const thirdVersion = [
  heading(3, RIGHT, false),
  ...ROWS.map(([title], i) =>
    row(`new${i}`, title, [RIGHT, columnY(i)], [148, 46], {
      size: 15,
      inset: 14,
      fill: 'otherSoft',
      line: 'address',
      thick: 2,
    }),
  ),
];

const outOf = (boxes: readonly Box[], from: string) =>
  boxes.map((box) =>
    /\d$/.test(box.id) && !box.id.startsWith('version')
      ? { ...box, from: `${from}${box.id.at(-1)}` }
      : box,
  );

export const breakingChanges: Topic = {
  id: 'breaking-changes',
  name: 'Breaking changes',
  script: told as unknown as Script,
  voice,
  beats: [
    { on: 'mean.end', says: 'Then you say how.' },
    {
      on: 'steps.the',
      says: 'The old table, the new table, and what each row becomes.',
      shows: [
        ...said(before, 'steps.old'),
        ...said(after, 'steps.new'),
        { ...whole, on: 'steps.row' },
      ],
    },
    {
      on: 'steps.becomes-0.1',
      shows: [...before, ...after, whole, ...halves],
    },
    {
      on: 'beside',
      says: 'The new version is written beside the old one, in the same table.',
      tints: { same: 'accent', table: 'accent' },
      shows: [store, app(LEFT), ...firstVersion(false)],
      into: {
        before: 'table',
        after: 'table',
        extra: 'table',
        whole: 'old0',
        half1: 'table',
        half2: 'table',
      },
    },
    {
      on: 'beside.written',
      shows: [
        store,
        app(LEFT),
        ...firstVersion(false),
        ...outOf(secondVersion(RIGHT, false), 'old'),
      ],
    },
    {
      on: 'beside.then',
      says: 'Then your app switches over,',
      shows: [
        store,
        app(RIGHT),
        ...firstVersion(false),
        ...secondVersion(RIGHT, false),
      ],
    },
    {
      on: 'beside.and',
      says: 'and the old one goes to sleep.',
      shows: [
        store,
        app(RIGHT),
        ...firstVersion(true),
        ...secondVersion(RIGHT, false),
      ],
    },
    {
      on: 'next',
      says: 'When version three comes, version one is deleted.',
      tints: { deleted: 'bad' },
    },
    {
      on: 'next.deleted-0.1',
      shows: [store, app(RIGHT), ...secondVersion(RIGHT, false)],
    },
    {
      on: 'next.two',
      says: 'Two becomes three, and those two stay.',
      tints: { stay: 'green' },
      shows: [store, app(LEFT), ...secondVersion(LEFT, false)],
    },
    {
      on: 'next.three:2',
      shows: [
        store,
        app(LEFT),
        ...secondVersion(LEFT, false),
        ...outOf(thirdVersion, 'title'),
      ],
    },
    {
      on: 'next.stay-0.2',
      shows: [store, app(RIGHT), ...secondVersion(LEFT, true), ...thirdVersion],
    },
  ],
};
