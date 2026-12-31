import type { Colour } from './colours.ts';
import { TIGHT } from './draw.ts';
import type { Box, Line, Scene, Script } from './film.ts';

const HEAVY = 720;
const LEADS = 0.1;
const OPENS = -3;
const ROOM = { width: 340, height: 290 };

export interface Beat {
  readonly on: string;
  readonly says?: string;
  readonly tints?: Readonly<Record<string, Colour>>;
  readonly shows?: readonly Box[];
  readonly into?: Readonly<Record<string, string>>;
}

export interface Topic {
  readonly id: string;
  readonly name: string;
  readonly script: Script;
  readonly voice: string;
  readonly beats: readonly Beat[];
}

export interface Size {
  readonly width: number;
  readonly height: number;
  readonly isWide: boolean;
}

export const WIDE: Size = { width: 800, height: 450, isWide: true };
export const TALL: Size = { width: 380, height: 510, isWide: false };
export const STILL = { width: 380, height: 285 };

export const clock = (seconds: number) =>
  `0:${String(Math.floor(seconds)).padStart(2, '0')}`;

export const questionIn = ({ script }: Topic) => script.lines[0]!.text;

export const answersIn = ({ script }: Topic) =>
  script.lines
    .slice(1)
    .map(({ text }) => text.replaceAll('*', '').replaceAll("'", '’'));

const HEARD: Readonly<Record<string, string>> = {
  stdtoolkit: 'std',
  replicatoolkit: 'replica',
  sql: 'sequel',
  sqlite: 'sequel',
  dynamodb: 'dynamo',
  indexeddb: 'indexed',
  tanstack: 'tan',
};

const heardAs = (word: string) => {
  const plain = word.toLowerCase().replaceAll(/[^a-z0-9]/g, '');
  return HEARD[plain] ?? plain;
};

const lineNamed = (script: Script, id: string) => {
  const line = script.lines.find((one) => one.id === id);
  if (!line) throw new Error(`Nobody says "${id}".`);
  return line;
};

const timeOn = (script: Script, moment: string) => {
  const [, id = '', word, nth = '1', more = '0'] =
    /^(\w+)(?:\.(\w+))?(?::(\d))?([+-][\d.]+)?$/.exec(moment) ?? [];
  const line = lineNamed(script, id);
  const heard = line.words.filter(([one]) => one === word)[Number(nth) - 1];
  if (!word) return line.at + Number(more);
  if (word === 'end') return line.end + Number(more);
  if (!heard) throw new Error(`"${id}" does not say "${word}".`);
  return heard[1] + Number(more);
};

interface Setting {
  readonly name: string;
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly widest: number;
  readonly at: number;
  readonly line?: Line;
  readonly ink?: Colour;
  readonly tints?: Readonly<Record<string, Colour>>;
  readonly layer: number;
}

export type Measure = (text: string, size: number) => number;

export const measureIn = (family: string): Measure => {
  const pen = document.createElement('canvas').getContext('2d')!;
  return (text, size) => {
    pen.font = `${HEAVY} 100px ${family}`;
    return (pen.measureText(text).width / 100 + text.length * TIGHT) * size;
  };
};

const rowsWithin = (
  words: readonly { readonly wide: number }[],
  gap: number,
  widest: number,
) => {
  const rows: number[] = [];
  let row = -1;
  let far = Infinity;
  for (const { wide } of words) {
    if (far + wide > widest) {
      row += 1;
      far = 0;
    }
    rows.push(row);
    far += wide + gap;
  }
  return rows;
};

const evenRows = (
  words: readonly { readonly wide: number }[],
  gap: number,
  widest: number,
) => {
  const narrowest = Math.max(...words.map(({ wide }) => wide));
  const fewest = rowsWithin(words, gap, widest).at(-1);
  let limit = widest;
  while (
    limit - 4 >= narrowest &&
    rowsWithin(words, gap, limit - 4).at(-1) === fewest
  )
    limit -= 4;
  return rowsWithin(words, gap, limit);
};

const setWords = (measure: Measure, setting: Setting): Box[] => {
  const { name, text, x, y, size, widest, at, line, layer } = setting;
  const gap = size * 0.23;
  const lead = size * (size > 50 ? 1.08 : 1.14);
  const pad = size * 0.08;
  const words = text
    .split(' ')
    .map((word) => ({ word, wide: measure(word, size) }));
  const rows = evenRows(words, gap, widest);
  const middle = (rows.at(-1) ?? 0) / 2;
  let next = line?.words.findIndex(([, said]) => said >= at - LEADS) ?? 0;
  let far = 0;
  return words.map(({ word, wide }, i) => {
    const row = rows[i]!;
    if (row !== rows[i - 1]) far = 0;
    const said = line?.words.findIndex(
      ([one], k) => k >= next && one === heardAs(word),
    );
    const heard = said === undefined ? undefined : line?.words[said];
    if (heard) next = said! + 1;
    const box: Box = {
      id: `${name}-${i}`,
      x: x + far - pad,
      y: y + (row - middle) * lead - size * 0.62,
      width: wide + pad * 2,
      height: size * 1.24,
      text: word,
      size,
      weight: HEAVY,
      align: 'center',
      ink: setting.tints?.[heardAs(word)] ?? setting.ink ?? 'ink',
      layer,
      rises: true,
      ...(heard && { late: Math.max(0, heard[1] - at - LEADS) }),
    };
    far += wide + gap;
    return box;
  });
};

const largestSize = (
  measure: Measure,
  text: string,
  widest: number,
  { height, isWide }: Size,
) => {
  const words = text.split(' ');
  for (let px = isWide ? 84 : 58; px > 34; px -= 2) {
    const set = words.map((word) => ({ wide: measure(word, px) }));
    const rows = rowsWithin(set, px * 0.23, widest).at(-1)! + 1;
    const isInside = set.every(({ wide }) => wide <= widest);
    if (isInside && rows * px * 1.08 < height * 0.6) return px;
  }
  return 34;
};

const magnify = (box: Box, by: number, x: number, y: number): Box => ({
  ...box,
  x: x + box.x * by,
  y: y + box.y * by,
  width: box.width * by,
  height: box.height * by,
  size: (box.size ?? 13) * by,
  radius: (box.radius ?? 0) * by,
  inset: (box.inset ?? 0) * by,
  layer: (box.layer ?? 1) + 1,
});

const layOut = ({ width, height, isWide }: Size) =>
  isWide
    ? {
        left: 48,
        question: { y: height * 0.4, widest: width * 0.76 },
        words: { y: height / 2, size: 43, widest: 326 },
        picture: { x: 584, y: height / 2, width: 384, height: height - 64 },
      }
    : {
        left: 26,
        question: { y: height * 0.4, widest: width - 52 },
        words: { y: 88, size: 31, widest: width - 52 },
        picture: { x: width / 2, y: 328, width: width - 32, height: 320 },
      };

const zoomInto = (room: { readonly width: number; readonly height: number }) =>
  Math.min(room.width / ROOM.width, room.height / ROOM.height, 1.3);

export const tell = (
  { script, beats }: Topic,
  size: Size,
  measure: Measure,
): readonly Scene[] => {
  const { left, question, words: written, picture } = layOut(size);
  const asked = script.lines[0]!;
  const zoom = zoomInto(picture);
  const scenes: Scene[] = [
    {
      at: OPENS,
      boxes: setWords(measure, {
        ...question,
        name: 'question',
        text: asked.text,
        x: left,
        size: largestSize(measure, asked.text, question.widest, size),
        at: OPENS,
        layer: 20,
      }),
      into: {},
    },
  ];
  let words: Box[] = [];
  let shows: readonly Box[] = [];
  for (const beat of beats) {
    const at = timeOn(script, beat.on) - LEADS;
    if (beat.says)
      words = setWords(measure, {
        ...written,
        name: beat.on,
        text: beat.says,
        x: left,
        at,
        line: script.lines.findLast((line) => line.at - 0.7 <= at)!,
        ...(beat.tints && { tints: beat.tints }),
        layer: 18,
      });
    shows = beat.shows ?? shows;
    const drawn = shows.map((box) => {
      const late = box.on && timeOn(script, box.on) - LEADS - at;
      return {
        ...magnify(box, zoom, picture.x, picture.y),
        ...(late && { late: Math.max(0.3, late) }),
      };
    });
    scenes.push({ at, boxes: [...words, ...drawn], into: beat.into ?? {} });
  }
  return scenes;
};

export const lastPicture = ({ beats }: Topic): Scene => {
  const { width, height } = STILL;
  const { shows = [] } = beats.findLast((beat) => beat.shows) ?? {};
  const left = Math.min(...shows.map(({ x }) => x));
  const top = Math.min(...shows.map(({ y }) => y));
  const across = Math.max(...shows.map((box) => box.x + box.width)) - left;
  const down = Math.max(...shows.map((box) => box.y + box.height)) - top;
  const zoom = Math.min((width - 48) / across, (height - 44) / down, 1.1);
  const x = width / 2 - (left + across / 2) * zoom;
  const y = height / 2 - (top + down / 2) * zoom;
  return {
    at: 0,
    boxes: shows.map((box) => magnify(box, zoom, x, y)),
    into: {},
  };
};
