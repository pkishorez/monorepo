import { HEIGHT } from '../../../shared/player/index.ts';
import {
  box,
  card,
  codeCard,
  FIELD,
  type Fields,
  glow,
  GROUP,
  growing,
  item,
  type ItemLook,
  type Items,
  JOINED_COLUMNS,
  KEY,
  oneTable,
  ORDER_COLUMNS,
  type Piece,
  type Pieces,
  shape,
  sqlTable,
  table,
  title,
  USER_COLUMNS,
  words,
  yours,
} from '../pieces.ts';
import { during } from '../telling.ts';
import {
  ADA,
  ORDER_1,
  ORDER_2,
  ORDER_3,
  ORDER_4,
  SAM,
  type Thing,
} from '../things.ts';

const USERS = [
  ['ada', ADA],
  ['sam', SAM],
] as const;
const ORDERS = [
  ['order1', ORDER_1],
  ['order2', ORDER_2],
  ['order3', ORDER_3],
] as const;
const ALL = [...USERS, ...ORDERS];

const LETTER = 50;
const NAME = [
  ['s', 'ingle'],
  ['t', 'able'],
  ['d', 'esign'],
] as const;

const nameSpelled = ({ textWidth }: Pieces, count: number): Piece =>
  NAME.map(([letter, rest], i) => {
    const width = textWidth(letter, LETTER, 720);
    const style = {
      radius: 0,
      size: LETTER,
      weight: 720,
      layer: 6,
    };
    const y = 90 + i * 66;
    return [
      box(`logo.${i}`, 104, y, width, 80, {
        ...style,
        text: letter,
        ink: 'accent',
      }),
      count > i
        ? box(`logo.${i}rest`, 104 + width, y, 200, 80, {
            ...style,
            text: rest,
            ink: 'ink',
          })
        : [],
    ];
  });

const sql = ({ textWidth }: Pieces) => {
  const pill = (text: string) => textWidth(text, 12, 620) + 15;
  const matching = { pill };
  const users = (look = {}) =>
    sqlTable('table', 'users', 14, USER_COLUMNS, USERS, look);
  const orders = (look = {}) =>
    sqlTable('orders', 'orders', 142, ORDER_COLUMNS, ORDERS, look);
  const withName = ({ kind, group, key, fields }: Thing): Thing => ({
    kind,
    group,
    key,
    fields: ['Ada', ...fields],
  });
  const joined = growing(
    sqlTable(
      'joined',
      "Ada's orders, joined",
      298,
      JOINED_COLUMNS,
      [
        ['joined1', withName(ORDER_1)],
        ['joined2', withName(ORDER_3)],
      ],
      { isSolid: true },
    ),
    {
      joined1: 'order1',
      'joined1.key': 'order1.key',
      'joined1.field1': 'order1.field0',
      joined2: 'order3',
      'joined2.key': 'order3.key',
      'joined2.field1': 'order3.field0',
    },
  );
  return {
    users: users({ from: 'logo.1rest' }),
    both: [users(), orders()],
    matched: [users(matching), orders(matching)],
    joined: [users(matching), orders(matching), joined],
  };
};

const piles = (users: number, orders: number, wait: number): Piece => {
  const pile = (
    ids: readonly string[],
    count: number,
    x: number,
    kind: 'user' | 'order',
  ) =>
    Array.from({ length: count }, (_, i) =>
      box(ids[i] ?? `${kind}${i}Bar`, x, 56 + i * 15, 144, 10, {
        radius: 4,
        fill: kind,
        layer: 3,
      }),
    );
  return [
    card('table', 10, 14, 172, 306),
    title('table.name', 'users', 24, 32),
    card('orders', 198, 14, 172, 306),
    title('orders.name', 'orders', 212, 32),
    pile(['ada', 'sam'], users, 24, 'user'),
    pile(['order1', 'order2', 'order3'], orders, 212, 'order'),
    words('wait.name', 'time to answer', 14, 352, { size: 12.5, ink: 'ink' }),
    box('wait', 14, 368, 352, 12, { radius: 6, fill: 'inner', line: 'hair' }),
    box('wait.bar', 14, 368, wait, 12, { radius: 6, fill: 'accent', layer: 2 }),
  ];
};

const together = (
  y = 44,
  step = 42,
  line: 'none' | 'accent' = 'none',
): Piece => [
  table(y, step * 5 + 74, 'one table', { line }),
  ALL.map(([id, { kind }], i) =>
    box(id, 20, y + 59 + i * step, 340, 28, {
      radius: 9,
      fill: kind,
      layer: 3,
      shadow: 0.22,
    }),
  ),
];

const five = (look: ItemLook = {}): Piece => [
  table(44, 284, 'one table'),
  ALL.map(([id, thing], i) => item(id, thing, 103 + i * 42, look)),
];

const ORDER_FIELDS: Fields = [
  ['orderId', KEY + 3],
  ['product', FIELD + 12],
  ['userId', FIELD],
];

const entities = (tags: readonly string[]): Piece => [
  yours(10, 128, 'your code'),
  tags[0]
    ? shape(
        'userShape',
        48,
        [
          ['userId', KEY + 3],
          ['name', FIELD],
        ],
        'user',
        { tag: tags[0] },
      )
    : [],
  tags[1]
    ? shape('orderShape', 90, ORDER_FIELDS, 'order', { tag: tags[1] })
    : [],
];

const keyed = (heads: readonly string[], look: ItemLook): Piece => [
  five(look),
  heads.map((text, i) =>
    words(`head${i}`, text, i ? 119 : 24, 92, { ink: 'accent' }),
  ),
];

const byUser = (look: ItemLook = {}): readonly Items[] => [
  [['ada', ADA]],
  [
    ['order1', ORDER_1, look],
    ['order3', ORDER_3, look],
  ],
  [['sam', SAM]],
  [['order2', ORDER_2]],
];

export const fourOrders = (last: ItemLook = {}): readonly Items[] => [
  [['ada', ADA]],
  [
    ['order1', ORDER_1],
    ['order3', ORDER_3],
    ['order4', ORDER_4, last],
  ],
  [['sam', SAM]],
  [['order2', ORDER_2]],
];

const marked = (items: Items, look: ItemLook): Items =>
  items.map(([id, thing]) => [id, thing, look]);

const askedForAda = ({ pill }: Pieces, rows: Items): Piece => [
  yours(250, 152),
  pill('question', "Ada's orders?", 257),
  rows.map(([id, thing, look], i) =>
    item(id, thing, 296 + i * 36, { tone: 'white', layer: 5, ...look }),
  ),
];

const newOrder = (number: number, ...fields: string[]): Thing => ({
  kind: 'order',
  group: '',
  key: `order ${number}`,
  fields,
});

const saving = () => {
  const schema = (tag: string, isBad = false) =>
    shape('shape', 95, ORDER_FIELDS, 'order', { tag, isBad });
  const missing = (edge: 'order' | 'bad') => [
    item('order5', newOrder(5), 95, {
      tone: 'white',
      widths: [0, KEY],
      edge,
    }),
    box('gap', 97, 99, FIELD + 8, 20, {
      radius: 6,
      fill: 'badSoft',
      line: 'bad',
      ink: 'bad',
      text: 'product?',
      isMono: true,
      size: 10.2,
      inset: 6,
      layer: 5,
    }),
  ];
  const three = oneTable(156, byUser());
  const four = oneTable(156, fourOrders());
  return {
    start: [codeCard('save'), schema('the schema'), three],
    order: [
      codeCard('save'),
      schema('it fits'),
      item('order4', newOrder(4, 'Chair', 'ada'), 95, {
        tone: 'white',
        layer: 6,
        widths: [0, KEY, FIELD + 12, FIELD],
      }),
      three,
    ],
    saved: [
      codeCard('save'),
      schema('the schema'),
      oneTable(156, fourOrders({ layer: 6 })),
    ],
    product: [codeCard('bad'), schema('the schema'), missing('order'), four],
    never: [codeCard('bad'), schema('refused', true), missing('bad'), four],
  };
};

export const theTable = (pieces: Pieces) => {
  const { users, both, matched, joined } = sql(pieces);
  const adasOrders = [oneTable(10, byUser()), glow(76, 66, 'order')];
  const entityNames = ['entity: User', 'entity: Order'];
  return [
    during('name', {
      start: pieces.logo(HEIGHT / 2, 46),
      comes: nameSpelled(pieces, 0),
      single: nameSpelled(pieces, 1),
      'single+0.3': nameSpelled(pieces, 2),
      'design+0.2': nameSpelled(pieces, 3),
    }),
    during('sql', {
      users,
      orders: both,
      match: matched,
      'join-0.3': joined,
    }),
    during('slow', { start: piles(2, 3, 40) }),
    during('grows', {
      grow: piles(9, 16, 330),
      decide: { shows: together(), into: { orders: 'table' } },
    }),
    during('entity', {
      describe: [entities([]), together(168, 36)],
      user: [entities(['a user']), together(168, 36)],
      order: [entities(['a user', 'an order']), together(168, 36)],
      'entity-0.2': [entities(entityNames), together(168, 36)],
    }),
    during('shared', {
      fields: [
        entities(['its own fields', 'its own fields']),
        together(168, 36),
      ],
      saved: [entities(entityNames), together(168, 36, 'accent')],
    }),
    during('apart', {
      start: together(),
      'tell+0.45': five({ widths: [0, KEY, FIELD] }),
    }),
    during('key', {
      'key-0.2': five(),
      first: keyed(['which group'], { mark: 'group' }),
      second: keyed(['which group', 'which one'], { mark: 'key' }),
    }),
    during('group', {
      orders: oneTable(100, byUser()),
      group: [oneTable(100, byUser({ mark: 'group' })), glow(166, 66, 'order')],
    }),
    during('query', {
      start: adasOrders,
      ask: [adasOrders, askedForAda(pieces, [])],
      get: [
        adasOrders,
        askedForAda(pieces, [
          ['answer1', ORDER_1, { from: 'order1' }],
          ['answer3', ORDER_3, { from: 'order3' }],
        ]),
      ],
    }),
    during('hand', {
      keys: oneTable(
        100,
        byUser().map((items) => marked(items, { mark: 'group' })),
      ),
    }),
    during('builds', {
      say: [codeCard('group'), oneTable(156, byUser())],
      builds: [
        codeCard('group'),
        shape(
          'shape',
          95,
          [
            ['Order#userId', GROUP + 3],
            ['orderId', KEY + 3],
            ['product', FIELD],
          ],
          'order',
          { tag: 'the key, built' },
        ),
        oneTable(156, byUser({ mark: 'group' })),
      ],
    }),
    during('check', saving()),
  ].flat();
};
