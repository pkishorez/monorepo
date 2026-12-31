import { TIGHT } from './draw.ts';
import type { Box, Line, Scene, Script } from './film.ts';
import { phrasesIn, type Word, wordsIn } from './phrases.ts';

const HEAVY = 720;
const LEADS = 0.1;
const STARTS = -1;
const SETTLES = 3;
const BEGINS = 0.5;
const HOLDS = 1.7;
const ROOM = 340;

export interface Beat {
  readonly on: string;
  readonly shows: readonly Box[];
  readonly into?: Readonly<Record<string, string>>;
}

export interface Lesson {
  readonly id: string;
  readonly name: string;
  readonly asks: string;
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

export const stepsIn = ({ script }: Lesson) =>
  script.lines.flatMap(({ id, step, at }) =>
    step ? [{ id, name: step, at: at - LEADS }] : [],
  );

export const clock = (seconds: number) =>
  `0:${String(Math.floor(seconds)).padStart(2, '0')}`;

const timeOn = ({ lines }: Script, moment: string) => {
  const [, id = '', key, nth = '1', more = '0'] =
    /^(\w+)(?:\.(\w+))?(?::(\d))?([+-][\d.]+)?$/.exec(moment) ?? [];
  const line = lines.find((one) => one.id === id);
  if (!line) throw new Error(`Nobody says "${id}".`);
  if (!key) return line.at + Number(more);
  if (key === 'end') return line.end + Number(more);
  const said = wordsIn(line).filter((word) => word.key === key)[
    Number(nth) - 1
  ];
  if (!said) throw new Error(`"${id}" does not say "${key}".`);
  return said.at + Number(more);
};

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

const setWords = (
  measure: Measure,
  words: readonly Word[],
  {
    name,
    x,
    y,
    size,
    widest,
  }: {
    readonly name: string;
    readonly x: number;
    readonly y: number;
    readonly size: number;
    readonly widest: number;
  },
): Box[] => {
  const gap = size * 0.23;
  const lead = size * 1.14;
  const pad = size * 0.08;
  const sized = words.map((word) => ({
    ...word,
    wide: measure(word.text, size),
  }));
  const rows = evenRows(sized, gap, widest);
  const middle = (rows.at(-1) ?? 0) / 2;
  let far = 0;
  return sized.map(({ text, at, isKey, wide }, i) => {
    const row = rows[i]!;
    if (row !== rows[i - 1]) far = 0;
    const box: Box = {
      id: `${name}-${i}`,
      x: x + far - pad,
      y: y + (row - middle) * lead - size * 0.62,
      width: wide + pad * 2,
      height: size * 1.24,
      text,
      size,
      weight: HEAVY,
      align: 'center',
      ink: isKey ? 'accent' : 'ink',
      layer: 18,
      rises: true,
      late: Math.max(0, at - words[0]!.at),
    };
    far += wide + gap;
    return box;
  });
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
        step: { x: 48, y: 54, size: 18 },
        words: { x: 48, y: height / 2 + 8, size: 43, widest: 326 },
        picture: { x: 584, y: height / 2, zoom: 384 / ROOM },
      }
    : {
        step: { x: 26, y: 34, size: 16 },
        words: { x: 26, y: 112, size: 30, widest: width - 52 },
        picture: { x: width / 2, y: 340, zoom: (width - 32) / ROOM },
      };

const heading = (
  number: number,
  name: string,
  { x, y, size }: { x: number; y: number; size: number },
): Box[] => {
  const round = size * 1.6;
  return [
    {
      id: 'step',
      x,
      y: y - round / 2,
      width: round,
      height: round,
      radius: round / 2,
      fill: 'strong',
      ink: 'onStrong',
      text: String(number),
      size: size * 0.86,
      weight: HEAVY,
      align: 'center',
      layer: 18,
    },
    {
      id: `step${number}`,
      x: x + round + size * 0.6,
      y: y - round / 2,
      width: 280,
      height: round,
      text: name,
      size,
      weight: 640,
      layer: 18,
      rises: true,
    },
  ];
};

interface Spot {
  readonly zoom: number;
  readonly x: number;
  readonly y: number;
}

const drawnIn = ({ zoom, x, y }: Spot, boxes: readonly Box[]) =>
  boxes.map((box) => magnify(box, zoom, x, y));

const onTheirWords = (boxes: readonly Box[], script: Script, at: number) =>
  boxes.map((box) => {
    const late = box.on && timeOn(script, box.on) - LEADS - at;
    return late ? { ...box, late: Math.max(0.3, late) } : box;
  });

const timed = ({ script, beats }: Lesson) =>
  beats.map(({ on, shows, into = {} }) => {
    const at = timeOn(script, on) - LEADS;
    return { at, shows: onTheirWords(shows, script, at), into };
  });

export const tell = (
  lesson: Lesson,
  size: Size,
  measure: Measure,
): readonly Scene[] => {
  const layout = layOut(size);
  const phrases = lesson.script.lines.flatMap((line) =>
    phrasesIn(line).map((words, i) => ({
      at: words[0]!.at - LEADS,
      words: setWords(measure, words, {
        ...layout.words,
        name: `${line.id}${i}`,
      }),
    })),
  );
  const scenes: Scene[] = [{ at: STARTS, boxes: [], into: {} }];
  const headings = stepsIn(lesson).map(({ name, at }, i) => ({
    at,
    step: heading(i + 1, name, layout.step),
  }));
  let step: readonly Box[] = [];
  let words: readonly Box[] = [];
  let shows: readonly Box[] = [];
  const moments = [...headings, ...phrases, ...timed(lesson)].toSorted(
    (a, b) => a.at - b.at,
  );
  for (const moment of moments) {
    const { at } = moment;
    if ('step' in moment) step = moment.step;
    else if ('words' in moment) words = moment.words;
    else shows = drawnIn(layout.picture, moment.shows);
    scenes.push({
      at,
      boxes: [...step, ...words, ...shows],
      into: 'into' in moment ? moment.into : {},
    });
  }
  return scenes;
};

const centred = (boxes: readonly Box[]) => {
  const left = Math.min(...boxes.map(({ x }) => x));
  const top = Math.min(...boxes.map(({ y }) => y));
  const width = Math.max(...boxes.map((box) => box.x + box.width)) - left;
  const height = Math.max(...boxes.map((box) => box.y + box.height)) - top;
  const zoom = Math.min(
    (STILL.width - 48) / width,
    (STILL.height - 44) / height,
    1.1,
  );
  return {
    zoom,
    x: STILL.width / 2 - (left + width / 2) * zoom,
    y: STILL.height / 2 - (top + height / 2) * zoom,
  };
};

export const clipOn = (lesson: Lesson, line: Line) => {
  const { script } = lesson;
  const next = script.lines[script.lines.indexOf(line) + 1];
  const from = line.at - LEADS * 2;
  const to = next ? next.at - LEADS * 2 : Infinity;
  const beats = timed(lesson);
  const before = beats.findLast(({ at }) => at < from)?.shows ?? [];
  const during = beats.filter(({ at }) => at >= from && at < to);
  const spot = centred([...before, ...during.flatMap(({ shows }) => shows)]);
  const settled = before.map((box) => ({ ...box, late: 0 }));
  const scenes: Scene[] = [
    { at: -SETTLES, boxes: drawnIn(spot, settled), into: {} },
  ];
  let seconds = BEGINS;
  for (const { shows, into } of during) {
    scenes.push({ at: seconds, boxes: drawnIn(spot, shows), into });
    seconds += HOLDS + Math.max(0, ...shows.map(({ late = 0 }) => late));
  }
  return { scenes, seconds };
};

export const lastPicture = ({ beats }: Lesson): Scene => {
  const { shows } = beats.at(-1)!;
  return { at: 0, boxes: drawnIn(centred(shows), shows), into: {} };
};
