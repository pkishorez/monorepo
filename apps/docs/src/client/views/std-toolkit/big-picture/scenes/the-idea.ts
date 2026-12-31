import type { Kind } from '../things.ts';
import { box, card, type Piece, type Pieces, words } from '../pieces.ts';
import { during } from '../telling.ts';

const DATABASES = [
  { name: 'DynamoDB', x: 73, width: 84 },
  { name: 'SQLite', x: 165, width: 62 },
  { name: 'browser', x: 235, width: 72 },
];

const JOBS: readonly (readonly [string, Kind])[] = [
  ['one table for everything', 'user'],
  ['checks what you save', 'order'],
  ['brings old data along', 'address'],
];

const NAME = {
  width: 260,
  align: 'center',
  size: 15,
  weight: 680,
  ink: 'ink',
} as const;

const toolkit = ({ logo }: Pieces, y: number): Piece => [
  box('toolkit', 40, y, 300, 72, {
    radius: 18,
    fill: 'userSoft',
    line: 'user',
    layer: 2,
    shadow: 0.6,
  }),
  logo(y + 36, 22),
];

export const between = (
  pieces: Pieces,
  look: {
    readonly hasApp?: boolean;
    readonly hasDatabase?: boolean;
    readonly databases?: number;
  } = {},
): Piece => [
  look.hasApp
    ? [
        card('yours', 60, 24, 260, 84),
        words('yours.name', 'your app', 60, 66, NAME),
      ]
    : [],
  toolkit(pieces, 172),
  look.hasDatabase
    ? [
        card('database', 60, 322, 260, 84),
        words(
          'database.name',
          'the database',
          60,
          look.databases ? 342 : 364,
          NAME,
        ),
        DATABASES.slice(0, look.databases ?? 0).map(({ name, x, width }) =>
          box(`${name}Pill`, x, 364, width, 28, {
            fill: 'userSoft',
            line: 'user',
            ink: 'ink',
            text: name,
            align: 'center',
            size: 12,
            weight: 640,
            layer: 3,
          }),
        ),
      ]
    : [],
];

const jobs = (pieces: Pieces, count: number, lit?: number): Piece => [
  toolkit(pieces, 34),
  JOBS.slice(0, count).map(([text, kind], i) => {
    const y = 140 + i * 78;
    const opacity = lit === undefined || lit === i ? 1 : 0.3;
    return [
      card(`job${i}`, 40, y, 300, 62, { opacity }),
      box(`job${i}.number`, 54, y + 15, 32, 32, {
        radius: 16,
        fill: kind,
        text: `${i + 1}`,
        ink: 'dark',
        size: 14,
        weight: 700,
        align: 'center',
        layer: 3,
        opacity,
      }),
      words(`job${i}.name`, text, 100, y + 31, {
        size: 15,
        weight: 660,
        ink: 'ink',
        opacity,
      }),
    ];
  }),
];

export const theIdea = (pieces: Pieces) => {
  const both = { hasApp: true, hasDatabase: true };
  return [
    during('idea', {
      start: between(pieces),
      app: between(pieces, { hasApp: true }),
      database: between(pieces, both),
    }),
    during('same', {
      dynamo: between(pieces, { ...both, databases: 1 }),
      sq: between(pieces, { ...both, databases: 2 }),
      browser: between(pieces, { ...both, databases: 3 }),
    }),
    during('jobs', {
      three: jobs(pieces, 0),
      'one-0.5': jobs(pieces, 1),
      'checks-0.4': jobs(pieces, 2),
      when: jobs(pieces, 3),
    }),
    during('why', { why: jobs(pieces, 3, 0) }),
  ].flat();
};
