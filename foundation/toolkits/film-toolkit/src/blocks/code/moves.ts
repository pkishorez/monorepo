import type { Colour } from '../../theme/index.ts';
import { type Action, mix, smooth, type When } from '../../time/index.ts';
import type { Act } from '../block.ts';
import { colourAt } from './highlight.ts';

const WORDS = /=>|[\w$]+|'[^']*'|[^\s]/g;

const GOES = 0.25;
const GLIDES = 0.6;
const COMES = 0.35;
const NEXT_LINE = 0.09;
const MOSTLY = 0.6;
const DIMS = 0.35;

interface Place {
  readonly row: number;
  readonly column: number;
  readonly from: number;
}

interface Token {
  readonly text: string;
  readonly colour: Colour;
  readonly first: number;
  readonly places: Place[];
}

interface Draft {
  readonly start: number;
  readonly end: number;
  readonly source: string;
  readonly newFrom: number;
}

interface Mark {
  readonly start: number;
  readonly on: ReadonlySet<Token> | undefined;
}

export interface Band {
  readonly row: number;
  readonly from: number;
  readonly to: number;
  readonly words: readonly string[];
  readonly seen: (t: number) => number;
}

type Parts = string | readonly string[];

export interface Shown {
  readonly text: string;
  readonly colour: Colour;
  readonly row: number;
  readonly column: number;
  readonly seen: number;
}

const wordsIn = (source: string) => {
  const colour = colourAt(source);
  let from = 0;
  return source.split('\n').flatMap((line, row) => {
    const start = from;
    from += line.length + 1;
    return [...line.matchAll(WORDS)].map(({ 0: text, index }) => ({
      text,
      colour: colour(start + index),
      place: { row, column: index, from: start + index },
    }));
  });
};

const startsOf = (source: string, part: string) => {
  const starts: number[] = [];
  for (
    let at = source.indexOf(part);
    at >= 0;
    at = source.indexOf(part, at + 1)
  )
    starts.push(at);
  return starts;
};

const pairUp = (
  before: readonly { readonly text: string }[],
  after: readonly { readonly text: string }[],
): ReadonlyMap<number, number> => {
  const longest = Array.from({ length: before.length + 1 }, () =>
    Array.from({ length: after.length + 1 }, () => 0),
  );
  const at = (i: number, j: number) => longest[i]?.[j] ?? 0;
  for (let i = before.length - 1; i >= 0; i -= 1)
    for (let j = after.length - 1; j >= 0; j -= 1)
      longest[i]![j] =
        before[i]!.text === after[j]!.text
          ? at(i + 1, j + 1) + before[i]!.text.length
          : Math.max(at(i + 1, j), at(i, j + 1));
  const pairs = new Map<number, number>();
  for (let [i, j] = [0, 0]; i < before.length && j < after.length;) {
    if (before[i]!.text === after[j]!.text) pairs.set(j++, i++);
    else if (at(i + 1, j) >= at(i, j + 1)) i += 1;
    else j += 1;
  }
  return pairs;
};

const lettersIn = (words: readonly { readonly text: string }[]) =>
  words.reduce((sum, { text }) => sum + text.length, 0);

const keepLines = (
  pairs: ReadonlyMap<number, number>,
  before: readonly Token[],
  after: ReturnType<typeof wordsIn>,
): ReadonlyMap<number, number> => {
  const rowBefore = (i: number) => before[i]?.places.at(-1)?.row;
  return new Map(
    [...pairs].filter(([i, old]) => {
      const row = after[i]?.place.row;
      const line = after.filter(({ place }) => place.row === row);
      const same = after.filter(
        ({ place }, j) =>
          place.row === row &&
          pairs.has(j) &&
          rowBefore(pairs.get(j)!) === rowBefore(old),
      );
      return lettersIn(same) >= lettersIn(line) * MOSTLY;
    }),
  );
};

export const makeMoves =
  (lines: number, columns: number, dim: number) => (act: Act) => {
    const tokens: Token[] = [];
    const drafts: Draft[] = [];
    const marks: Mark[] = [];
    let free = 0;

    const begin = (when: When) => Math.max(act.startAt(when), free);
    const finish = (what: string, start: number, end: number) => {
      free = end;
      return act.did(what, start, end);
    };
    const written = () =>
      tokens
        .filter(({ first, places }) => first + places.length === drafts.length)
        .toSorted(
          (a, b) => (a.places.at(-1)?.from ?? 0) - (b.places.at(-1)?.from ?? 0),
        );

    const write = (source: string, when: When = {}): Action => {
      const rows = source.split('\n');
      const longest = Math.max(...rows.map((row) => row.length));
      if (rows.length > lines || longest > columns)
        throw new Error(
          `This code is ${rows.length} lines of ${longest} letters, and its block holds ${lines} of ${columns}`,
        );
      const start = begin(when);
      const words = wordsIn(source);
      const before = written();
      const pairs = keepLines(pairUp(before, words), before, words);
      const newRows = words
        .filter((_, i) => !pairs.has(i))
        .map(({ place }) => place.row);
      words.forEach(({ text, colour, place }, i) => {
        const old = before[pairs.get(i) ?? -1];
        if (old) old.places.push(place);
        else
          tokens.push({ text, colour, first: drafts.length, places: [place] });
      });
      const newFrom = Math.min(...newRows);
      const settled = drafts.length ? GOES + GLIDES : 0;
      const comes = newRows.length
        ? (Math.max(...newRows) - newFrom) * NEXT_LINE + COMES
        : 0;
      const end = start + settled + comes;
      if (marks.at(-1)?.on) marks.push({ start, on: undefined });
      drafts.push({ start, end, source, newFrom });
      return finish('write', start, end);
    };

    const mark = (parts: Parts = [], when: When = {}): Action => {
      const start = begin(when);
      const { source = '' } = drafts.at(-1) ?? {};
      const ranges = [parts].flat().flatMap((part) => {
        const found = startsOf(source, part);
        if (found.length === 0)
          throw new Error(`The code does not say "${part}"`);
        return found.map((from) => ({ from, to: from + part.length }));
      });
      const on = written().filter(({ places }) => {
        const { from: at = -1 } = places.at(-1) ?? {};
        return ranges.some(({ from, to }) => at >= from && at < to);
      });
      marks.push({ start, on: ranges.length ? new Set(on) : undefined });
      return finish('mark', start, start + DIMS);
    };

    const loud = (token: Token, t: number) =>
      marks.reduce(
        (now, { start, on }) =>
          t < start
            ? now
            : mix(
                now,
                !on || on.has(token) ? 1 : dim,
                smooth((t - start) / DIMS),
              ),
        1,
      );

    const shown = (token: Token, t: number): Shown => {
      const now = drafts.findLastIndex(({ start }) => start <= t);
      const draft = drafts[now];
      const { text, colour } = token;
      const hidden = { text, colour, row: 0, column: 0, seen: 0 };
      if (!draft) return hidden;
      const s = t - draft.start;
      const here = token.places[now - token.first];
      const before = token.places[now - token.first - 1];
      if (here && before) {
        const way = smooth((s - GOES * 0.6) / GLIDES);
        return {
          text,
          colour,
          row: mix(before.row, here.row, way),
          column: mix(before.column, here.column, way),
          seen: loud(token, t),
        };
      }
      if (here) {
        const comes =
          (now > 0 ? GOES + GLIDES : 0) +
          (here.row - draft.newFrom) * NEXT_LINE;
        const seen = smooth((s - comes) / COMES) * loud(token, t);
        return { text, colour, row: here.row, column: here.column, seen };
      }
      if (before) {
        const seen = (1 - smooth(s / GOES)) * loud(token, draft.start);
        return { text, colour, row: before.row, column: before.column, seen };
      }
      return hidden;
    };

    const bands = (): readonly Band[] =>
      marks.flatMap(({ start, on }, i) => {
        if (!on) return [];
        const now = drafts.findLastIndex((draft) => draft.start <= start);
        const ends = marks[i + 1]?.start ?? Infinity;
        const places = [...on].flatMap(({ text, first, places }) => {
          const place = places[now - first];
          return place
            ? [{ ...place, text, to: place.column + text.length }]
            : [];
        });
        return [...new Set(places.map(({ row }) => row))].map((row) => {
          const line = places.filter((place) => place.row === row);
          return {
            row,
            from: Math.min(...line.map(({ column }) => column)),
            to: Math.max(...line.map(({ to }) => to)),
            words: line.map(({ text }) => text),
            seen: (t: number) =>
              smooth((t - start) / DIMS) * (1 - smooth((t - ends) / DIMS)),
          };
        });
      });

    return {
      write,
      mark,
      bands,
      textAt: (t: number) => tokens.map((token) => shown(token, t)),
    };
  };

export type CodeMoves = ReturnType<ReturnType<typeof makeMoves>>;
