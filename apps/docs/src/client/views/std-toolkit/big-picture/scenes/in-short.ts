import {
  growing,
  type ItemLook,
  type Items,
  oneTable,
  type Pieces,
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
} from '../things.ts';
import { everything, VERSION_1, VERSION_2 } from './new-fields.ts';
import { badge } from './snapshots.ts';
import { between } from './the-idea.ts';

const withHome = (look: ItemLook = {}): readonly Items[] => [
  [['ada', ADA]],
  [['home', addressAt('ada', 'Berlin'), look]],
  [
    ['order1', ORDER_1_DESK],
    ['order3', ORDER_3],
    ['order4', ORDER_4],
  ],
  [['sam', SAM]],
  [['order2', ORDER_2]],
];

export const inShort = (pieces: Pieces) =>
  [
    during('short', { start: oneTable(96, everything()) }),
    during('r1', {
      keys: oneTable(
        96,
        everything().map((items) =>
          items.map(([id, thing]) => [id, thing, { mark: 'group' }] as const),
        ),
      ),
    }),
    during('r2', {
      fields: oneTable(96, everything(ADA_IN_BERLIN, VERSION_2, VERSION_1)),
      migration: growing(oneTable(80, withHome({ from: 'ada' })), {
        'home.field0': 'ada.field1',
      }),
    }),
    during('r3', {
      live: [
        yours(10, 50, 'your new code'),
        badge(pieces, 'checked, then live', 'good'),
        oneTable(80, withHome()),
      ],
    }),
    during('end', {
      start: {
        shows: between(pieces, { hasApp: true, hasDatabase: true }),
        into: Object.fromEntries(
          [
            'table',
            'ada',
            'home',
            'order1',
            'order3',
            'order4',
            'sam',
            'order2',
          ].map((id) => [id, 'database']),
        ),
      },
    }),
  ].flat();
