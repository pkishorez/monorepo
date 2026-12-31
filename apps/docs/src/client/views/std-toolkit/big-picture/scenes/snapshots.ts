import {
  box,
  FIELD,
  GROUP,
  grouped,
  type ItemLook,
  KEY,
  type Piece,
  type Pieces,
  shape,
  table,
  words,
  yours,
} from '../pieces.ts';
import { during } from '../telling.ts';
import {
  ADA_IN_BERLIN,
  ORDER_3,
  ORDER_4,
  productKey,
  SAM,
  type Thing,
} from '../things.ts';
import { VERSION_1, VERSIONS } from './new-fields.ts';

type Tone = 'plain' | 'good' | 'bad';

const TONES = {
  plain: { fill: 'userSoft', line: 'user', ink: 'ink' },
  good: { fill: 'orderSoft', line: 'order', ink: 'ink' },
  bad: { fill: 'badSoft', line: 'bad', ink: 'bad' },
} as const;

export const badge = ({ pill }: Pieces, text: string, tone: Tone = 'plain') =>
  pill('badge', text, 13, { weight: 660, ...TONES[tone] });

const code = (
  look: {
    readonly versions?: number;
    readonly change?: 'unseen' | 'seen';
    readonly isLit?: boolean;
    readonly isNew?: boolean;
  } = {},
): Piece => {
  const { versions = 2, change, isLit = false, isNew = false } = look;
  return [
    yours(6, 144, 'your code', isLit ? { line: 'accent' } : {}),
    VERSIONS.slice(0, versions).map((fields, i) => {
      const isChanged = !i && change !== undefined;
      const isBad = isChanged && change === 'seen';
      return shape(
        `version${i + 1}`,
        42 + i * 34,
        isChanged
          ? [
              ['userId', KEY + 3],
              ['fullName', FIELD + 12],
            ]
          : fields,
        'user',
        {
          tag: isBad ? 'changed' : `version ${i + 1}`,
          isBad,
          from: isNew && i === 2 ? 'version2' : undefined,
          shares: 3,
        },
      );
    }),
  ];
};

interface PictureLook {
  readonly versions?: number;
  readonly isLit?: boolean;
  readonly isBad?: boolean;
  readonly from?: string;
}

const picture = (
  id: 'file' | 'kept',
  name: string,
  { versions = 2, isLit, isBad, from }: PictureLook = {},
): Piece => {
  const isFile = id === 'file';
  const y = isFile ? 156 : 374;
  return [
    box(id, isFile ? 10 : 20, y, isFile ? 360 : 340, 40, {
      radius: 12,
      fill: isFile ? 'card' : 'inner',
      line: isLit ? 'accent' : 'hair',
      layer: 5,
      shadow: isFile ? 0.6 : 0,
      from,
    }),
    words(`${id}.name`, name, 30, y + 20, {
      weight: 660,
      ink: 'ink',
      layer: 9,
    }),
    Array.from({ length: versions }, (_, i) =>
      box(`${id}.version${i}`, 148 + i * 70, y + 9, 64, 22, {
        radius: 11,
        ...TONES[isBad && !i ? 'bad' : 'plain'],
        text: `version ${i + 1}`,
        size: 10.5,
        weight: 620,
        align: 'center',
        layer: 8,
        from: from && `${from}.version${i}`,
      }),
    ),
  ];
};

const file = (look?: PictureLook) => picture('file', 'snapshot file', look);

const saved = (
  look: {
    readonly picture?: PictureLook;
    readonly sam?: ItemLook;
    readonly hasSecondKeys?: boolean;
    readonly isSafe?: boolean;
  } = {},
): Piece => {
  const keys = (order: Thing): ItemLook =>
    look.hasSecondKeys
      ? { second: productKey(order), widths: [GROUP, KEY, 54] }
      : {};
  return [
    grouped(238, [
      [['ada', ADA_IN_BERLIN]],
      [['sam', SAM, look.sam]],
      [
        ['order3', ORDER_3, keys(ORDER_3)],
        ['order4', ORDER_4, keys(ORDER_4)],
      ],
    ]),
    table(204, look.picture ? 216 : 172, 'the table', {
      line: look.isSafe ? 'order' : 'none',
    }),
    look.picture ? picture('kept', 'snapshot', look.picture) : [],
  ];
};

export const theSnapshots = (pieces: Pieces) => {
  const kept = saved({ picture: {} });
  const test = badge(pieces, 'CI test');
  const deploy = badge(pieces, 'deploy');
  const stopped = badge(pieces, 'deploy stops', 'bad');
  const unseen = code({ change: 'unseen' });
  const seen = code({ change: 'seen' });
  const seenLit = code({ change: 'seen', isLit: true });
  const three = code({ versions: 3 });
  const threeFile = file({ versions: 3 });
  return [
    during('oops', {
      start: [code(), saved()],
      change: [unseen, saved()],
    }),
    during('danger', {
      saved: [seen, saved({ sam: VERSION_1 })],
      read: [
        seen,
        saved({ sam: { tag: "can't read", tagInk: 'bad', edge: 'bad' } }),
      ],
      snapshot: [code(), picture('file', 'snapshot'), saved()],
    }),
    during('places', {
      file: [code(), file({ isLit: true }), saved()],
      inside: [
        code(),
        file(),
        saved({ picture: { from: 'file', isLit: true } }),
      ],
    }),
    during('ci', {
      test: [code(), test, file(), kept],
      compares: [code({ isLit: true }), test, file({ isLit: true }), kept],
      changed: [seenLit, test, file({ isLit: true, isBad: true }), kept],
      fails: [
        seen,
        badge(pieces, 'CI test fails', 'bad'),
        file({ isBad: true }),
        kept,
      ],
    }),
    during('deploy', {
      deploy: [unseen, deploy, file(), kept],
      compares: [
        code({ change: 'unseen', isLit: true }),
        deploy,
        file(),
        saved({ picture: { isLit: true } }),
      ],
      fit: [
        seenLit,
        deploy,
        file(),
        saved({ picture: { isLit: true, isBad: true } }),
      ],
      stops: [seen, stopped, file(), saved({ picture: { isBad: true } })],
      data: [seen, stopped, file(), saved({ picture: {}, isSafe: true })],
    }),
    during('added', {
      start: [code(), file(), kept],
      added: [code({ versions: 3, isNew: true }), threeFile, kept],
    }),
    during('fine', {
      good: [three, deploy, threeFile, kept],
      picture: [
        three,
        deploy,
        threeFile,
        saved({ picture: { versions: 3, isLit: true } }),
      ],
      missing: [
        three,
        deploy,
        threeFile,
        saved({ picture: { versions: 3 }, hasSecondKeys: true }),
      ],
      live: [
        three,
        badge(pieces, 'live', 'good'),
        threeFile,
        saved({ picture: { versions: 3 }, hasSecondKeys: true }),
      ],
    }),
  ].flat();
};
