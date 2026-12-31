import {
  box,
  card,
  codeCard,
  FIELD,
  growing,
  item,
  type Items,
  KEY,
  oneTable,
  type Piece,
  title,
  yours,
} from '../pieces.ts';
import { during } from '../telling.ts';
import {
  ADA,
  ADA_IN_BERLIN,
  addressAt,
  ORDER_1_DESK,
  ORDER_2,
  ORDER_3,
  ORDER_4,
  SAM,
  SAM_IN_ROME,
  type Thing,
} from '../things.ts';

const ADAS_HOME = addressAt('ada', 'Berlin');
const SAMS_HOME = addressAt('sam', 'Rome');

const VERSION_1: readonly Items[] = [
  [['ada', ADA_IN_BERLIN]],
  [
    ['order1', ORDER_1_DESK],
    ['order3', ORDER_3],
    ['order4', ORDER_4],
  ],
  [['sam', SAM_IN_ROME]],
  [['order2', ORDER_2]],
];

const VERSION_2: readonly (readonly [string, Thing, string])[] = [
  ['newAda', ADA, 'ada'],
  ['newAdasHome', ADAS_HOME, 'ada'],
  ['newOrder1', ORDER_1_DESK, 'order1'],
  ['newOrder3', ORDER_3, 'order3'],
  ['newOrder4', ORDER_4, 'order4'],
  ['newSam', SAM, 'sam'],
  ['newSamsHome', SAMS_HOME, 'sam'],
  ['newOrder2', ORDER_2, 'order2'],
];

const ALL = VERSION_2.length;

const adaWith = (addresses: readonly string[], from?: string): Piece => [
  yours(10, 128, 'Ada'),
  item('copy', ADA_IN_BERLIN, 46, {
    tone: 'white',
    layer: 5,
    widths: [0, KEY, FIELD, FIELD],
    from,
  }),
  addresses.map((name, i) =>
    box(`address${i}`, 20 + i * 76, 90, 68, 28, {
      fill: 'address',
      ink: 'dark',
      text: name,
      size: 12,
      weight: 640,
      align: 'center',
      layer: 4,
    }),
  ),
  oneTable(166, VERSION_1),
];

const split = growing(
  [
    yours(10, 128, 'one item becomes two'),
    item('copy', ADA, 46, {
      tone: 'white',
      layer: 5,
      widths: [0, KEY, FIELD],
    }),
    item('copiedHome', ADAS_HOME, 90, {
      tone: 'white',
      layer: 5,
      from: 'address0',
    }),
    oneTable(166, VERSION_1),
  ],
  { 'copiedHome.field0': 'copy.field1' },
);

const sideBySide = (
  look: {
    readonly made?: number;
    readonly had?: number;
    readonly inUse?: 1 | 2;
    readonly isFaint?: boolean;
  } = {},
): Piece => {
  const { made = 0, had = made, inUse = 1, isFaint = false } = look;
  const left = inUse === 1 ? 14 : 192;
  const half = (id: string, thing: Thing, x: number, i: number, more = {}) =>
    item(id, thing, 160 + i * 30, { x, widths: [0, 58, 44, 46], ...more });
  return [
    card('table', 10, 122, 360, 286),
    title('table.name', 'version 1', 26, 143),
    title('table.newName', 'version 2', 206, 143),
    box('inUse', left, 126, 174, 278, { radius: 13, line: 'accent', layer: 2 }),
    box(`inUse.on${inUse}`, left + 104, 132, 62, 22, {
      radius: 11,
      fill: 'userSoft',
      ink: 'accent',
      text: 'in use',
      size: 11,
      weight: 660,
      align: 'center',
      layer: 4,
    }),
    VERSION_1.flat().map(([id, thing], i) =>
      half(id, thing, 22, i, { tone: inUse === 1 ? 'own' : 'grey' }),
    ),
    VERSION_2.slice(0, made).map(([id, thing, from], i) =>
      half(id, thing, 202, i, {
        layer: 5,
        opacity: isFaint ? 0.35 : 1,
        from: i < had ? undefined : from,
      }),
    ),
  ];
};

export const theMigrations = () => {
  const step = codeCard('step');
  return [
    during('two', {
      start: oneTable(166, VERSION_1),
      ada: adaWith([], 'ada'),
      home: adaWith(['home']),
      work: adaWith(['home', 'work']),
      needs: split,
    }),
    during('table', {
      whole: oneTable(96, VERSION_1, 'one table, version 1', 'accent'),
      write: [step, oneTable(130, VERSION_1, 'one table, version 1')],
    }),
    during('beside', {
      never: [step, sideBySide()],
      writes: [step, sideBySide({ made: 2, had: 0 })],
      beside: [step, sideBySide({ made: 5, had: 2 })],
      same: [step, sideBySide({ made: ALL, had: 5 })],
    }),
    during('live', {
      old: [step, sideBySide({ made: ALL, isFaint: true })],
      single: [step, sideBySide({ made: ALL })],
      switches: [step, sideBySide({ made: ALL, inUse: 2 })],
    }),
    during('fails', { start: [step, sideBySide({ made: 4 })] }),
    during('safe', {
      fix: [step, sideBySide()],
      over: [step, sideBySide({ made: ALL, had: 0 })],
    }),
    during('pause', {
      save: [
        yours(10, 98),
        box('paused', 24, 46, 150, 36, {
          radius: 18,
          fill: 'grey',
          ink: 'dark',
          text: 'saving is paused',
          size: 13,
          weight: 650,
          align: 'center',
          layer: 4,
        }),
        sideBySide({ made: ALL }),
      ],
    }),
  ].flat();
};
