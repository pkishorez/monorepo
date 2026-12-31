import {
  box,
  codeCard,
  FIELD,
  type Fields,
  item,
  type ItemLook,
  type Items,
  KEY,
  oneTable,
  type Piece,
  type Pieces,
  shape,
  yours,
} from '../pieces.ts';
import { during } from '../telling.ts';
import {
  ADA,
  ADA_IN_BERLIN,
  ADA_NO_CITY,
  ORDER_1_DESK,
  ORDER_2,
  ORDER_3,
  ORDER_4,
  SAM,
  type Thing,
} from '../things.ts';

export const VERSION_1: ItemLook = { tag: 'version 1' };
export const VERSION_2: ItemLook = { tag: 'version 2' };

const FIELDS_1: Fields = [
  ['userId', KEY + 3],
  ['name', FIELD],
];
const FIELDS_3: Fields = [...FIELDS_1, ['city', 58], ['language', 74]];

export const VERSIONS: readonly Fields[] = [
  FIELDS_1,
  FIELDS_3.slice(0, 3),
  FIELDS_3,
];

export const everything = (
  ada: Thing = ADA,
  adasLook: ItemLook = {},
  samsLook: ItemLook = {},
): readonly Items[] => [
  [['ada', ada, adasLook]],
  [
    ['order1', ORDER_1_DESK],
    ['order3', ORDER_3],
    ['order4', ORDER_4],
  ],
  [['sam', SAM, samsLook]],
  [['order2', ORDER_2]],
];

const versionOne = shape('version1', 122, FIELDS_1, 'user', {
  tag: 'version 1',
});

const versionTwo = (city = 'city', from?: string) =>
  shape('version2', 154, [...FIELDS_1, [city, 96]], 'user', {
    tag: 'version 2',
    from,
    shares: 2,
  });

const stepLine = box('stepLine', 16, 87, 348, 19, {
  radius: 6,
  fill: 'userSoft',
  layer: 3,
});

const reading = (
  { pill }: Pieces,
  thing?: Thing,
  look: ItemLook = {},
  step = '',
): Piece => [
  yours(10, 128),
  thing
    ? item('read', thing, 52, {
        tone: 'white',
        layer: 5,
        widths: [0, KEY, FIELD, FIELD],
        ...look,
      })
    : [],
  step
    ? pill('step', step, 96, {
        size: 12,
        weight: 600,
        height: 28,
        pads: 28,
        side: 'start',
      })
    : [],
];

const stored = (ada: Thing = ADA, look: ItemLook = VERSION_1) =>
  oneTable(166, everything(ada, look, VERSION_1));

const SAMS_FIELDS = ['Sam', 'empty', 'English'];

const versions = (
  count: number,
  look: { readonly samAt?: number; readonly isNew?: boolean } = {},
): Piece => {
  const { samAt, isNew = false } = look;
  return [
    yours(10, 152, 'your code'),
    VERSIONS.slice(0, count).map((fields, i) =>
      shape(`version${i + 1}`, 42 + i * 38, fields, 'user', {
        tag: `version ${i + 1}`,
        from: isNew && i === 2 ? 'version2' : undefined,
        shares: 3,
      }),
    ),
    samAt === undefined
      ? []
      : item(
          'copy',
          { ...SAM, fields: SAMS_FIELDS.slice(0, samAt + 1) },
          42 + samAt * 38,
          {
            tone: 'white',
            layer: 6,
            widths: [0, KEY, FIELD, 58, 72],
            from: samAt ? undefined : 'sam',
          },
        ),
    oneTable(178, everything(ADA_IN_BERLIN, VERSION_2, VERSION_1)),
  ];
};

export const theNewFields = (pieces: Pieces) => {
  const seen: ItemLook = { ...VERSION_1, tagInk: 'accent' };
  const step = 'your step: the city starts empty';
  const plain = oneTable(188, everything());
  const old = oneTable(188, everything(ADA, VERSION_1, VERSION_1));
  const emptyCity = versionTwo('city: empty');
  return [
    during('city', { start: oneTable(96, everything()) }),
    during('version', {
      looks: [codeCard('user1', 26), plain],
      one: [codeCard('user1', 26), versionOne, plain],
      two: [
        codeCard('user2'),
        versionOne,
        versionTwo('city', 'version1'),
        plain,
      ],
    }),
    during('step', {
      step: [codeCard('user2'), stepLine, versionOne, versionTwo(), plain],
      empty: [codeCard('user2'), stepLine, versionOne, emptyCity, plain],
    }),
    during('still', { ada: [codeCard('user2'), versionOne, emptyCity, old] }),
    during('stamp', {
      says: [
        codeCard('user2'),
        versionOne,
        emptyCity,
        oneTable(188, everything(ADA, seen, seen)),
      ],
    }),
    during('readit', { read: [reading(pieces), stored()] }),
    during('reads', {
      sees: [reading(pieces, ADA, { ...VERSION_1, from: 'ada' }), stored()],
      runs: [reading(pieces, ADA, VERSION_1, step), stored()],
      get: [reading(pieces, ADA_NO_CITY, VERSION_2, step), stored()],
    }),
    during('stored', {
      saved: [reading(pieces, ADA_NO_CITY, VERSION_2), stored(ADA, seen)],
    }),
    during('save', {
      save: [reading(pieces, ADA_IN_BERLIN, VERSION_2), stored()],
      stored: {
        shows: [reading(pieces), stored(ADA_IN_BERLIN, VERSION_2)],
        into: {
          read: 'ada',
          'read.key': 'ada.key',
          'read.field0': 'ada.field0',
          'read.field1': 'ada.field1',
        },
      },
    }),
    during('third', { version: versions(2) }),
    during('chain', {
      step: versions(3, { isNew: true }),
      something: versions(3, { samAt: 0 }),
      goes: versions(3, { samAt: 1 }),
      both: versions(3, { samAt: 2 }),
    }),
    during('whole', { start: versions(3) }),
    during('never', {
      follow: versions(3, { samAt: 0 }),
      evolving: versions(3, { samAt: 2 }),
    }),
  ].flat();
};
