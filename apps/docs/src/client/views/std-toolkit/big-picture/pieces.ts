import { type Box, WIDTH } from '../../shared/player/index.ts';
import type { Colour } from '../../shared/player/index.ts';
import code from './code.json' with { type: 'json' };
import { type Kind, ownerKey, type Thing } from './things.ts';

export type Piece = Box | readonly Piece[];
type Style = Partial<Omit<Box, 'id' | 'x' | 'y' | 'width' | 'height'>>;

const isGroup = (piece: Piece): piece is readonly Piece[] =>
  Array.isArray(piece);

export const boxesIn = (piece: Piece): readonly Box[] =>
  isGroup(piece) ? piece.flatMap(boxesIn) : [piece];

export const growing = (
  piece: Piece,
  from: Readonly<Record<string, string>>,
): Piece =>
  boxesIn(piece).map((box) =>
    from[box.id] ? { ...box, from: from[box.id] } : box,
  );

export const box = (
  id: string,
  x: number,
  y: number,
  width: number,
  height: number,
  style: Style = {},
): Box => ({ id, x, y, width, height, radius: 14, ...style });

export const card = (
  id: string,
  x: number,
  y: number,
  width: number,
  height: number,
  style: Style = {},
) =>
  box(id, x, y, width, height, {
    fill: 'card',
    shadow: 1,
    layer: 1,
    radius: 16,
    ...style,
  });

export const words = (
  id: string,
  text: string,
  x: number,
  y: number,
  { width = 0, ...style }: Style & { readonly width?: number } = {},
) => {
  const size = style.size ?? 11.5;
  return box(id, x, y - size * 0.8, width, size * 1.6, {
    radius: 0,
    text,
    size,
    weight: 600,
    ink: 'quiet',
    layer: 4,
    ...style,
  });
};

const TITLE = { size: 12.5, weight: 700, ink: 'ink' } as const;

export const title = (id: string, text: string, x: number, y: number) =>
  words(id, text, x, y, TITLE);

export const tag = (id: string, text: string, y: number, style: Style = {}) =>
  words(id, text, 266, y, { width: 90, align: 'end', size: 10.5, ...style });

export const table = (
  y: number,
  height: number,
  name: string,
  style: Style = {},
) => [
  card('table', 10, y, 360, height, style),
  title('table.name', name, 24, y + 16),
];

export const yours = (
  y: number,
  height: number,
  name = 'your app',
  style: Style = {},
) => [
  card('yours', 10, y, 360, height, {
    fill: 'inner',
    shadow: 0,
    line: 'hair',
    ...style,
  }),
  title('yours.name', name, 24, y + 16),
];

const CODE_LINE = 16.5;

export const codeCard = (name: keyof typeof code, y = 10): Piece => {
  const lines = code[name] as unknown as readonly NonNullable<Box['code']>[];
  return [
    card('code', 10, y, 360, lines.length * CODE_LINE + 24),
    lines.map((line, i) =>
      box(`code${i}.line`, 24, y + 12 + i * CODE_LINE, 330, CODE_LINE, {
        radius: 0,
        code: line,
        size: 10.8,
        layer: 4,
      }),
    ),
  ];
};

export const GROUP = 92;
export const KEY = 68;
export const FIELD = 68;

type ItemPart = 'group' | 'key' | 'field0' | 'field1' | 'second';

export interface ItemLook {
  readonly x?: number;
  readonly tone?: 'own' | 'white' | 'grey';
  readonly edge?: Colour;
  readonly tag?: string;
  readonly tagInk?: Colour;
  readonly widths?: readonly number[];
  readonly hasPlainKey?: boolean;
  readonly second?: string;
  readonly mark?: ItemPart | undefined;
  readonly opacity?: number;
  readonly layer?: number;
  readonly from?: string | undefined;
}

export const item = (
  id: string,
  { kind, group, key, fields }: Thing,
  y: number,
  look: ItemLook = {},
): Piece => {
  const {
    x = 20,
    tone = 'own',
    widths = fields.length > 1 ? [GROUP, KEY, 50, 52] : [GROUP, KEY, FIELD],
    opacity = 1,
    layer = 3,
    mark,
    from,
    second,
  } = look;
  const [groupWidth = 0, keyWidth = 0, ...fieldWidths] = widths;
  const isWhite = tone === 'white';
  const part = (
    name: ItemPart,
    left: number,
    width: number,
    text: string,
    style: Style,
  ) =>
    box(`${id}.${name}`, left, y + 4, width, 20, {
      radius: 6,
      text,
      size: 11.5,
      weight: 600,
      ink: 'dark',
      inset: 7,
      opacity,
      layer: layer + 1,
      line: mark === name ? 'dark' : 'none',
      ...style,
    });
  const keyStyle = { isMono: true, size: 10.4, fill: 'notch' } as const;
  const grown = (name: ItemPart) => (from ? { from: `${from}.${name}` } : {});
  const keyLeft = x + 4 + (groupWidth ? groupWidth + 3 : 0);
  const fieldsLeft = keyLeft + keyWidth + 3;
  const leftEdge = (i: number) =>
    fieldWidths.slice(0, i).reduce((sum, width) => sum + width, fieldsLeft);
  const end = leftEdge(fields.length);
  return [
    box(id, x, y, end + 2 + (second ? 90 : 0) - x, 28, {
      radius: 9,
      fill: tone === 'own' ? kind : tone,
      line: look.edge ?? (isWhite ? kind : 'none'),
      shadow: isWhite ? 0.7 : 0.22,
      layer,
      opacity,
      from,
    }),
    groupWidth
      ? part('group', x + 4, groupWidth, group, {
          ...keyStyle,
          ...grown('group'),
        })
      : [],
    part('key', keyLeft, keyWidth, key, {
      ...keyStyle,
      fill: look.hasPlainKey ? 'none' : 'notch',
      ...grown('key'),
    }),
    fields.map((text, i) => {
      const name = i ? 'field1' : 'field0';
      return part(
        i > 1 ? (`field${i}` as ItemPart) : name,
        leftEdge(i),
        fieldWidths[i]!,
        text,
        {
          ...(text === 'empty' && { opacity: opacity * 0.72 }),
          ...(from && { from: `${from}.field${i}` }),
        },
      );
    }),
    second ? part('second', end, 88, second, keyStyle) : [],
    look.tag
      ? tag(`${id}.tag`, look.tag, y + 14, {
          opacity,
          ink: look.tagInk ?? 'quiet',
        })
      : [],
  ];
};

export type Items = readonly (readonly [
  id: string,
  thing: Thing,
  look?: ItemLook | undefined,
])[];

const ROW = 30;
const BETWEEN = 6;

const groupsHeight = (groups: readonly Items[]) =>
  groups.reduce((sum, items) => sum + items.length * ROW + BETWEEN, 0);

export const grouped = (y: number, groups: readonly Items[]): Piece =>
  groups.map((items, g) => {
    const top = y + groupsHeight(groups.slice(0, g));
    return items.map(([id, thing, look], i) =>
      item(id, thing, top + i * ROW, look),
    );
  });

export const oneTable = (
  y: number,
  groups: readonly Items[],
  name = 'one table',
  line: Colour = 'none',
): Piece => [
  grouped(y + 34, groups),
  table(y, groupsHeight(groups) + 34, name, { line }),
];

export const glow = (
  y: number,
  height: number,
  tone: 'order' | 'accent' = 'accent',
) =>
  box('glow', 15, y, 350, height, {
    radius: 13,
    line: tone,
    fill: tone === 'order' ? 'orderSoft' : 'userSoft',
    layer: 2,
  });

export type Fields = readonly (readonly [name: string, width: number])[];

export const shape = (
  id: string,
  y: number,
  fields: Fields,
  kind: Kind,
  look: {
    readonly tag?: string;
    readonly isBad?: boolean;
    readonly from?: string | undefined;
    readonly shares?: number;
  } = {},
): Piece => {
  const { isBad = false, from, shares = 0 } = look;
  const leftEdge = (i: number) =>
    fields.slice(0, i).reduce((sum, [, width]) => sum + width, 23);
  const line = isBad ? 'bad' : kind;
  return [
    box(id, 20, y, leftEdge(fields.length) - 17, 28, {
      radius: 9,
      line,
      fill: isBad ? 'badSoft' : 'inner',
      layer: 2,
      from,
    }),
    fields.map(([name, width], i) => [
      box(`${id}.field${i}`, leftEdge(i), y + 4, width, 20, {
        radius: 6,
        text: name,
        isMono: true,
        size: 10.2,
        inset: 8,
        ink: 'quiet',
        layer: 2,
        from: from && i < shares ? `${from}.field${i}` : undefined,
      }),
      i
        ? box(`${id}.rule${i}`, leftEdge(i), y + 6, 1.1, 16, {
            radius: 0,
            fill: line,
            layer: 2,
          })
        : [],
    ]),
    look.tag
      ? tag(`${id}.tag`, look.tag, y + 14, { ink: isBad ? 'bad' : 'quiet' })
      : [],
  ];
};

interface Column {
  readonly part: 'group' | 'key' | 'field0' | 'field1';
  readonly name: string;
  readonly x: number;
  readonly width: number;
}

export const USER_COLUMNS: readonly Column[] = [
  { part: 'key', name: 'id', x: 0, width: 92 },
  { part: 'field0', name: 'name', x: 92, width: 100 },
];

export const ORDER_COLUMNS: readonly Column[] = [
  { part: 'key', name: 'id', x: 0, width: 92 },
  { part: 'group', name: 'user', x: 92, width: 100 },
  { part: 'field0', name: 'product', x: 200, width: 100 },
];

export const JOINED_COLUMNS: readonly Column[] = [
  { part: 'field0', name: 'name', x: 0, width: 92 },
  { part: 'key', name: 'order', x: 92, width: 100 },
  { part: 'field1', name: 'product', x: 200, width: 100 },
];

const SQL_ROW = 28;
const SQL_TOP = 53;

const cellText = (thing: Thing, part: Column['part']) => {
  if (part === 'group') return ownerKey(thing);
  if (part === 'key') return thing.key;
  return thing.fields[part === 'field0' ? 0 : 1];
};

export const sqlTable = (
  id: string,
  name: string,
  y: number,
  columns: readonly Column[],
  rows: readonly (readonly [id: string, thing: Thing])[],
  look: {
    readonly pill?: (text: string) => number;
    readonly isSolid?: boolean;
    readonly from?: string;
  } = {},
): Piece => {
  const { pill, isSolid = false } = look;
  return [
    card(id, 10, y, 360, SQL_TOP + rows.length * SQL_ROW + 8, {
      ...(look.from && { from: look.from }),
    }),
    title(`${id}.name`, name, 24, y + 16),
    box(`${id}Head`, 18, y + 28, 344, 22, {
      radius: 7,
      fill: 'inner',
      layer: 2,
    }),
    columns.map((column) =>
      words(`${id}Head.${column.part}`, column.name, 28 + column.x, y + 39, {
        size: 10.5,
        weight: 660,
        width: column.width,
      }),
    ),
    rows.map(([row, thing], i) => {
      const top = y + SQL_TOP + i * SQL_ROW;
      return [
        box(row, 18, top, 344, 26, {
          radius: 7,
          fill: isSolid ? 'card' : 'none',
          layer: isSolid ? 5 : 3,
        }),
        i
          ? box(`${row}.rule`, 26, top - 1, 328, 1, {
              radius: 0,
              fill: 'hair',
              layer: 2,
            })
          : [],
        columns.map(({ part, x, width }) => {
          const text = cellText(thing, part) ?? '';
          const isKey = part === 'key' || part === 'group';
          const isPill =
            pill && (part === 'group' || (thing.kind === 'user' && isKey));
          return box(
            `${row}.${part}`,
            21 + x,
            top + 3,
            isPill ? pill(text) : width,
            20,
            {
              radius: 6,
              text,
              size: 12,
              weight: isKey ? 620 : 540,
              inset: 7,
              layer: isSolid ? 6 : 4,
              ink: 'ink',
              fill: isPill
                ? text === 'sam'
                  ? 'otherSoft'
                  : 'userSoft'
                : 'none',
            },
          );
        }),
      ];
    }),
  ];
};

export const piecesFor = (sans: string) => {
  const pen = document.createElement('canvas').getContext('2d')!;
  const textWidth = (text: string, size: number, weight: number) => {
    pen.font = `${weight} 100px ${sans}`;
    const tight = size > 20 ? 1 - 0.025 * 1.9 : 1;
    return (pen.measureText(text).width / 100) * size * tight;
  };

  const pill = (
    id: string,
    text: string,
    y: number,
    look: Style & {
      readonly size?: number;
      readonly height?: number;
      readonly pads?: number;
      readonly side?: 'start' | 'center' | 'end';
    } = {},
  ) => {
    const {
      size = 11.5,
      weight = 620,
      height = 24,
      pads = 24,
      side = 'end',
      ...style
    } = look;
    const width = textWidth(text, size, weight) + pads;
    const x = { start: 20, center: (WIDTH - width) / 2, end: 356 - width };
    return box(id, x[side], y, width, height, {
      radius: height / 2,
      fill: 'userSoft',
      line: 'user',
      text,
      size,
      weight,
      align: 'center',
      layer: 4,
      ...style,
    });
  };

  const LETTERS = ['s', 't', 'd', '-toolkit'];

  const logo = (y: number, size: number): Piece => {
    const widths = LETTERS.map((text) => textWidth(text, size, 720));
    const total = widths.reduce((sum, width) => sum + width, 0);
    return LETTERS.map((text, i) =>
      box(
        `logo.${i}`,
        widths
          .slice(0, i)
          .reduce((sum, width) => sum + width, (WIDTH - total) / 2),
        y - size * 0.8,
        widths[i]!,
        size * 1.6,
        {
          radius: 0,
          text,
          size,
          weight: 720,
          ink: i < 3 ? 'accent' : 'ink',
          layer: 6,
        },
      ),
    );
  };

  return { textWidth, pill, logo };
};

export type Pieces = ReturnType<typeof piecesFor>;
