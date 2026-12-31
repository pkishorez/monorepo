import {
  glow,
  GROUP,
  growing,
  item,
  type ItemLook,
  type Items,
  KEY,
  oneTable,
  type Piece,
  type Pieces,
  yours,
} from '../pieces.ts';
import { during } from '../telling.ts';
import {
  ADA,
  ORDER_1,
  ORDER_1_DESK,
  ORDER_2,
  ORDER_3,
  ORDER_4,
  ownerKey,
  productKey,
  SAM,
  type Thing,
} from '../things.ts';
import { fourOrders } from './one-table.ts';

type SecondKeys = 'none' | 'there' | 'marked';

const withSecond = (order: Thing, mark?: ItemLook['mark']): ItemLook => ({
  second: productKey(order),
  widths: [GROUP, KEY, 54],
  mark,
});

const orders = (
  keys: SecondKeys,
  first = ORDER_1,
  firstLook?: ItemLook,
): Piece => {
  const secondKeys = (order: Thing) =>
    keys === 'none'
      ? {}
      : withSecond(order, keys === 'marked' ? 'second' : undefined);
  const groups: readonly Items[] = [
    [['ada', ADA]],
    [
      ['order1', first, firstLook ?? secondKeys(first)],
      ['order3', ORDER_3, secondKeys(ORDER_3)],
      ['order4', ORDER_4, secondKeys(ORDER_4)],
    ],
    [['sam', SAM]],
    [['order2', ORDER_2, secondKeys(ORDER_2)]],
  ];
  return oneTable(6, groups);
};

const index = (line: 'hair' | 'accent' = 'hair') =>
  yours(250, 172, 'index: orders by product', { line });

const byProduct = (order: Thing): Thing => ({
  ...order,
  group: productKey(order),
  fields: [ownerKey(order)],
});

const listed = (first: Thing, tops: readonly number[], isCopy = false): Piece =>
  (
    [
      ['4', ORDER_4],
      ['3', ORDER_3],
      ['1', first],
      ['2', ORDER_2],
    ] as const
  ).map(([number, order], i) =>
    item(`listed${number}`, isCopy ? order : byProduct(order), 284 + tops[i]!, {
      layer: 5,
      hasPlainKey: !isCopy,
    }),
  );

const COPIED = {
  listed1: 'order1',
  listed2: 'order2',
  listed3: 'order3',
  listed4: 'order4',
};

const PARTS = ['group', 'key', 'field0'];

const outOfTheTable = (piece: Piece) =>
  growing(
    piece,
    Object.fromEntries(
      Object.entries(COPIED).flatMap(([id, from]) => [
        [id, from],
        ...PARTS.map((part) => [`${id}.${part}`, `${from}.${part}`]),
      ]),
    ),
  );

export const theIndexes = ({ pill }: Pieces) => {
  const question = pill('question', 'Who bought a lamp?', 34, {
    size: 13,
    weight: 640,
    height: 34,
    pads: 30,
    side: 'center',
  });
  const four = oneTable(96, fourOrders());
  const looking = (y: number) => [question, four, glow(y, 36)];
  const list = listed(ORDER_1, [0, 36, 72, 102]);
  const moved = listed(ORDER_1_DESK, [0, 36, 66, 102]);
  const kept = [orders('there'), index()];
  return [
    during('lamp', { start: four, lamp: [question, four] }),
    during('scan', {
      look: looking(126),
      through: looking(192),
      every: looking(294),
    }),
    during('index', {
      index: [orders('none'), index()],
      list: [
        orders('none'),
        index(),
        outOfTheTable(listed(ORDER_1, [0, 36, 72, 108], true)),
      ],
      product: [orders('none'), index(), list],
    }),
    during('once', {
      second: [orders('marked'), index(), list],
      'second:2': [orders('there'), index('accent'), list],
    }),
    during('ask', {
      list: [kept, list],
      lamps: [kept, glow(352, 66, 'order'), list],
    }),
    during('edit', {
      lamp: [kept, list],
      desk: [
        orders('there', ORDER_1_DESK, withSecond(ORDER_1, 'field0')),
        index(),
        list,
      ],
    }),
    during('moves', {
      changes: [
        orders('there', ORDER_1_DESK, withSecond(ORDER_1_DESK, 'second')),
        index(),
        list,
      ],
      moves: [orders('there', ORDER_1_DESK), index(), moved],
    }),
    during('late', {
      start: orders('none', ORDER_1_DESK),
      index: [orders('none', ORDER_1_DESK), index()],
    }),
    during('reindex', {
      old: [orders('none', ORDER_1_DESK), index(), glow(72, 96)],
      writes: [orders('marked', ORDER_1_DESK), index()],
      after: [orders('there', ORDER_1_DESK), index(), outOfTheTable(moved)],
    }),
  ].flat();
};
