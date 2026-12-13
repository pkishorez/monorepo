import type { Choice } from '../../../tables.ts';
import {
  type Background,
  backgroundOf,
  frameOf,
  type Levels,
  levelAt,
  loudOf,
  quietestIn,
} from './audio.ts';
import { isFiller, type Range, type Sentence, type Word } from './words.ts';

export type CutKind = 'ad' | 'ask' | 'filler-talk';

export interface Cut {
  readonly from: number;
  readonly to: number;
  readonly kind: CutKind;
  readonly reason: string;
}

export type GoneKind = 'pause' | 'filler' | CutKind;

export interface Gone extends Range {
  readonly kind: GoneKind;
  readonly reason?: string;
  readonly text?: string;
}

export interface Plan {
  readonly fps: number;
  readonly origin: number;
  readonly duration: number;
  readonly length: number;
  readonly fade: number;
  readonly background: Background;
  readonly kept: ReadonlyArray<Range>;
  readonly removed: ReadonlyArray<Gone>;
}

export interface PlanInput {
  readonly words: ReadonlyArray<Word>;
  readonly sentences: ReadonlyArray<Sentence>;
  readonly cuts: ReadonlyArray<Cut>;
  readonly levels: Levels;
  readonly choice: Choice;
  readonly duration: number;
  readonly fps: number;
  readonly origin: number;
}

export const PAUSES: Readonly<
  Record<Choice, { readonly limit: number; readonly keep: number } | null>
> = {
  fillers: null,
  light: { limit: 1.5, keep: 0.8 },
  normal: { limit: 1, keep: 0.6 },
  heavy: { limit: 0.7, keep: 0.45 },
};

const EDGE_KEEP = 0.5;

const FILLER_LEAST = 0.35;

const PAD_BEFORE = 0.05;

const PAD_AFTER = 0.08;

const BREATH_BEFORE = 0.45;

const TAIL_AFTER = 0.25;

const BREATH_BELOW_SPEECH = 9;

const HIDDEN_SHORTEST = 0.12;

const HIDDEN_LONGEST = 1.2;

const HIDDEN_MARGIN = 0.08;

const HIDDEN_ISLAND = 0.06;

const NUDGE = 0.04;

const SMALLEST_PIECE = 0.2;

export const FADE = 0.03;

export const BUSY_FADE = 0.06;

interface Span extends Range {
  readonly words: ReadonlyArray<number>;
}

interface Removal extends Range {
  readonly owner: Cut | 'filler';
  readonly text: string;
}

const ownersOf = (input: PlanInput): Array<Cut | 'filler' | null> => {
  const owners: Array<Cut | 'filler' | null> = input.words.map((word) =>
    isFiller(word.text) ? 'filler' : null,
  );
  for (const cut of input.cuts)
    for (let n = cut.from; n <= cut.to; n++) {
      const sentence = input.sentences[n - 1];
      if (sentence === undefined) continue;
      for (let i = sentence.from; i <= sentence.to; i++) owners[i] = cut;
    }
  return owners;
};

const breathy = (levels: Levels, bg: Background, time: number) => {
  const db = levels.db[frameOf(levels, time)]!;
  return db > bg.quiet && db < bg.speech - BREATH_BELOW_SPEECH;
};

const widened = (
  input: PlanInput,
  bg: Background,
  index: number,
  limits: Range,
): Range => {
  const word = input.words[index]!;
  const { levels } = input;
  let start = Math.max(limits.start, word.start - PAD_BEFORE);
  const earliest = Math.max(limits.start, word.start - BREATH_BEFORE);
  while (
    start - levels.step >= earliest &&
    breathy(levels, bg, start - levels.step)
  )
    start -= levels.step;
  let end = Math.min(limits.end, word.end + PAD_AFTER);
  const latest = Math.min(limits.end, word.end + TAIL_AFTER);
  while (end + levels.step <= latest && breathy(levels, bg, end))
    end += levels.step;
  return { start, end };
};

const spansOf = (
  input: PlanInput,
  bg: Background,
  owners: ReadonlyArray<Cut | 'filler' | null>,
): Array<Span> => {
  const spans: Array<{ start: number; end: number; words: Array<number> }> = [];
  input.words.forEach((word, index) => {
    if (owners[index] !== null) return;
    const before = input.words[index - 1];
    const after = input.words[index + 1];
    const limits = {
      start: before === undefined ? 0 : before.end,
      end: after === undefined ? input.duration : after.start,
    };
    const range = widened(input, bg, index, limits);
    const last = spans.at(-1);
    if (last !== undefined && range.start <= last.end) {
      last.end = Math.max(last.end, range.end);
      last.words.push(index);
    } else spans.push({ ...range, words: [index] });
  });
  return spans;
};

const quietRun = (levels: Levels, range: Range, below: number) => {
  let run = 0;
  let longest = 0;
  const last = frameOf(levels, range.end);
  for (let frame = frameOf(levels, range.start); frame < last; frame++) {
    run = levels.db[frame]! < below ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  return longest * levels.step;
};

const islandIn = (levels: Levels, bg: Background, gap: Range, run: Range) =>
  quietRun(levels, { start: gap.start, end: run.start }, bg.quiet) >=
    HIDDEN_ISLAND &&
  quietRun(levels, { start: run.end, end: gap.end }, bg.quiet) >= HIDDEN_ISLAND;

const hiddenOf = (input: PlanInput, bg: Background): Array<Removal> => {
  if (bg.busy) return [];
  const found: Array<Removal> = [];
  for (let i = 0; i + 1 < input.words.length; i++) {
    const gap = {
      start: input.words[i]!.end,
      end: input.words[i + 1]!.start,
    };
    const inner = {
      start: gap.start + HIDDEN_MARGIN,
      end: gap.end - HIDDEN_MARGIN,
    };
    if (inner.end - inner.start < HIDDEN_SHORTEST) continue;
    for (const run of loudOf(
      input.levels,
      inner,
      bg.speech - BREATH_BELOW_SPEECH,
    )) {
      const length = run.end - run.start;
      if (
        length >= HIDDEN_SHORTEST &&
        length <= HIDDEN_LONGEST &&
        islandIn(input.levels, bg, gap, run)
      )
        found.push({
          start: run.start,
          end: run.end,
          owner: 'filler',
          text: '',
        });
    }
  }
  return found;
};

const removalsOf = (
  input: PlanInput,
  owners: ReadonlyArray<Cut | 'filler' | null>,
  bg: Background,
): Array<Removal> =>
  [
    ...input.words.flatMap((word, index) => {
      const owner = owners[index];
      return owner === null || owner === undefined
        ? []
        : [{ start: word.start, end: word.end, owner, text: word.text }];
    }),
    ...hiddenOf(input, bg),
  ].sort((a, b) => a.start - b.start);

const quietNear = (input: PlanInput, time: number, bounds: Range): number => {
  const candidates: Array<number> = [];
  for (
    let at = time - NUDGE;
    at <= time + NUDGE + 1e-9;
    at += input.levels.step
  )
    if (at >= bounds.start && at <= bounds.end) candidates.push(at);
  return quietestIn(input.levels, candidates) ?? time;
};

const quietWindow = (input: PlanInput, bounds: Range, length: number) => {
  const { levels } = input;
  const span = Math.max(1, Math.round(length / levels.step));
  const first = frameOf(levels, bounds.start);
  const last = frameOf(levels, bounds.end) - span;
  if (last <= first) {
    const middle = (bounds.start + bounds.end) / 2;
    return { start: middle - length / 2, end: middle + length / 2 };
  }
  let sum = 0;
  for (let i = first; i < first + span; i++) sum += 10 ** (levels.db[i]! / 10);
  let best = sum;
  let bestAt = first;
  for (let i = first + 1; i <= last; i++) {
    sum +=
      10 ** (levels.db[i + span - 1]! / 10) - 10 ** (levels.db[i - 1]! / 10);
    if (sum < best - 1e-12) {
      best = sum;
      bestAt = i;
    }
  }
  const start = levels.start + bestAt * levels.step;
  return { start, end: start + length };
};

const JOIN_MATCH = 6;

const JOIN_REACH = 1;

const quietEdges = (levels: Levels, range: Range, bg: Background) => {
  const { db } = levels;
  const at = (frame: number) =>
    db[Math.max(0, Math.min(db.length - 1, frame))]!;
  let first = frameOf(levels, range.start);
  let last = frameOf(levels, range.end) - 1;
  while (first < last && db[first]! > bg.quiet) first++;
  while (last > first && db[last]! > bg.quiet) last--;
  while (first < last) {
    const left = at(first - JOIN_REACH);
    const right = at(last + JOIN_REACH);
    if (
      Math.abs(left - right) <= JOIN_MATCH ||
      Math.max(left, right) <= bg.floor - JOIN_MATCH
    )
      break;
    if (left > right) first++;
    else last--;
  }
  return {
    start: levels.start + first * levels.step,
    end: levels.start + (last + 1) * levels.step,
  };
};

const cutIn = (
  input: PlanInput,
  bg: Background,
  region: Range,
  must: Range | null,
  pauseOf: number,
): Range | null => {
  const pause = PAUSES[input.choice];
  if (must === null) {
    if (pause === null || pauseOf <= pause.limit) return null;
    const length = Math.min(region.end - region.start, pauseOf - pause.keep);
    if (length <= 0) return null;
    const window = quietWindow(input, region, length);
    const placed = {
      start: quietNear(input, window.start, region),
      end: quietNear(input, window.end, region),
    };
    const quiet = quietEdges(input.levels, placed, bg);
    return quiet.end - quiet.start < 2 * input.levels.step ? null : quiet;
  }
  const left = Math.max(0, must.start - region.start);
  const right = Math.max(0, region.end - must.end);
  const keep =
    pause === null ? left + right : Math.min(left + right, pause.keep);
  const share = left + right === 0 ? 0.5 : left / (left + right);
  const start = must.start - Math.min(left, Math.max(0, left - keep * share));
  const end =
    must.end + Math.min(right, Math.max(0, right - keep * (1 - share)));
  const leftSide = { start: region.start, end: must.start };
  const rightSide = { start: must.end, end: region.end };
  return {
    start:
      pause === null
        ? quietNear(input, (region.start + must.start) / 2, leftSide)
        : quietNear(input, start, leftSide),
    end:
      pause === null
        ? quietNear(input, (must.end + region.end) / 2, rightSide)
        : quietNear(input, end, rightSide),
  };
};

const snapTo = (input: PlanInput, time: number, bounds: Range) => {
  const { fps, origin } = input;
  const at = (time - origin) * fps;
  const candidates = [
    Math.floor(at) - 1,
    Math.floor(at),
    Math.ceil(at),
    Math.ceil(at) + 1,
  ]
    .map((frame) => origin + frame / fps)
    .filter(
      (each) => each >= bounds.start - 1 / fps && each <= bounds.end + 1 / fps,
    );
  const near = candidates.filter((each) => Math.abs(each - time) <= 1 / fps);
  return (
    quietestIn(input.levels, near.length > 0 ? near : candidates) ??
    origin + Math.round(at) / fps
  );
};

const lastFrame = (input: PlanInput) =>
  input.origin +
  Math.floor((input.duration - input.origin) * input.fps + 1e-6) / input.fps;

const complement = (cuts: ReadonlyArray<Range>, end: number): Array<Range> => {
  const kept: Array<Range> = [];
  let at = 0;
  for (const cut of cuts) {
    if (cut.start > at) kept.push({ start: at, end: cut.start });
    at = Math.max(at, cut.end);
  }
  if (end > at) kept.push({ start: at, end });
  return kept;
};

const labelOf = (cut: Range, removals: ReadonlyArray<Removal>): Gone => {
  const inside = removals.filter(
    (removal) => removal.start < cut.end && removal.end > cut.start,
  );
  const claude = inside.find((removal) => removal.owner !== 'filler');
  const text = inside
    .map((removal) => removal.text)
    .filter((each) => each !== '')
    .join(' ');
  const said = text === '' ? {} : { text };
  if (claude !== undefined && claude.owner !== 'filler')
    return {
      ...cut,
      kind: claude.owner.kind,
      reason: claude.owner.reason,
      ...said,
    };
  if (inside.length > 0) return { ...cut, kind: 'filler', ...said };
  return { ...cut, kind: 'pause' };
};

export const plan = (input: PlanInput): Plan => {
  const bg = backgroundOf(input.levels, input.words);
  const owners = ownersOf(input);
  const spans = spansOf(input, bg, owners);
  const removals = removalsOf(input, owners, bg);
  const end = lastFrame(input);
  const raw: Array<Range> = [];
  const edges = input.choice === 'fillers' ? null : EDGE_KEEP;
  const firstSpan = spans[0];
  const lastSpan = spans.at(-1);
  if (firstSpan === undefined) {
    if (removals.length > 0) raw.push({ start: 0, end });
  } else {
    if (edges !== null && firstSpan.start > edges)
      raw.push({
        start: 0,
        end: quietNear(input, firstSpan.start - edges, {
          start: 0,
          end: firstSpan.start,
        }),
      });
    else {
      const head = removals.filter((removal) => removal.end <= firstSpan.start);
      if (head.length > 0)
        raw.push({
          start: 0,
          end: quietNear(input, (head.at(-1)!.end + firstSpan.start) / 2, {
            start: head.at(-1)!.end,
            end: firstSpan.start,
          }),
        });
    }
    for (let i = 0; i + 1 < spans.length; i++) {
      const a = spans[i]!;
      const b = spans[i + 1]!;
      const region = { start: a.end, end: b.start };
      const inside = removals.filter(
        (removal) => removal.end > region.start && removal.start < region.end,
      );
      const must =
        inside.length === 0
          ? null
          : {
              start: Math.max(
                region.start,
                Math.min(...inside.map((each) => each.start)),
              ),
              end: Math.min(
                region.end,
                Math.max(...inside.map((each) => each.end)),
              ),
            };
      const pauseOf =
        input.words[b.words[0]!]!.start - input.words[a.words.at(-1)!]!.end;
      const cut = cutIn(input, bg, region, must, pauseOf);
      if (cut === null || cut.end <= cut.start) continue;
      const barely =
        must !== null &&
        inside.every(({ owner }) => owner === 'filler') &&
        cut.end - cut.start < FILLER_LEAST;
      if (!barely) raw.push(cut);
    }
    if (edges !== null && end - lastSpan!.end > edges)
      raw.push({
        start: quietNear(input, lastSpan!.end + edges, {
          start: lastSpan!.end,
          end,
        }),
        end,
      });
    else {
      const tail = removals.filter((removal) => removal.start >= lastSpan!.end);
      if (tail.length > 0)
        raw.push({
          start: quietNear(input, (lastSpan!.end + tail[0]!.start) / 2, {
            start: lastSpan!.end,
            end: tail[0]!.start,
          }),
          end,
        });
    }
  }
  const snapped = raw
    .map((cut) => ({
      start: cut.start <= 0 ? 0 : snapTo(input, cut.start, cut),
      end: cut.end >= end ? end : snapTo(input, cut.end, cut),
    }))
    .filter((cut) => cut.end - cut.start >= 0.5 / input.fps)
    .sort((a, b) => a.start - b.start);
  let kept = complement(snapped, end);
  kept = kept.filter((piece) => {
    if (piece.end - piece.start >= SMALLEST_PIECE) return true;
    return input.words.some(
      (word, index) =>
        owners[index] === null &&
        (word.start + word.end) / 2 >= piece.start &&
        (word.start + word.end) / 2 < piece.end,
    );
  });
  const gaps = complement(kept, end).filter(
    (gap) => gap.end - gap.start >= 0.5 / input.fps,
  );
  return {
    fps: input.fps,
    origin: input.origin,
    duration: input.duration,
    length: kept.reduce((sum, piece) => sum + piece.end - piece.start, 0),
    fade: bg.busy ? BUSY_FADE : FADE,
    background: bg,
    kept,
    removed: gaps.map((gap) => labelOf(gap, removals)),
  };
};

export interface Join {
  readonly at: number;
  readonly gap: number;
  readonly jump: number;
}

export const joinsOf = (
  made: Plan,
  levels: Levels,
  words: ReadonlyArray<Word>,
): Array<Join> => {
  const joins: Array<Join> = [];
  const { quiet } = made.background;
  let at = 0;
  const middles = words.map((word) => (word.start + word.end) / 2);
  const inKept = (time: number) =>
    made.kept.some((piece) => time >= piece.start && time < piece.end);
  const keptWords = words.filter((_, index) => inKept(middles[index]!));
  for (let i = 0; i + 1 < made.kept.length; i++) {
    const a = made.kept[i]!;
    const b = made.kept[i + 1]!;
    at += a.end - a.start;
    const before = keptWords.filter((word) => word.end <= a.end + 0.02).at(-1);
    const after = keptWords.find((word) => word.start >= b.start - 0.02);
    const gap =
      (before === undefined ? 0 : Math.max(0, a.end - before.end)) +
      (after === undefined ? 0 : Math.max(0, after.start - b.start));
    const left = levelAt(levels, a.end - levels.step);
    const right = levelAt(levels, b.start);
    joins.push({
      at,
      gap,
      jump: Math.max(left, right) > quiet ? Math.abs(left - right) : 0,
    });
  }
  return joins;
};

export const totals = (removed: ReadonlyArray<Gone>) => {
  const sum = { pause: 0, filler: 0, ad: 0, ask: 0, 'filler-talk': 0 };
  for (const gone of removed) sum[gone.kind] += gone.end - gone.start;
  return sum;
};

export const frames = (
  kept: ReadonlyArray<Range>,
  fps: number,
  origin: number,
): Array<[number, number]> =>
  kept.map((range) => [
    Math.round((range.start - origin) * fps),
    Math.round((range.end - origin) * fps),
  ]);

export const batches = <A>(
  all: ReadonlyArray<A>,
  most = 80,
): Array<Array<A>> => {
  const found: Array<Array<A>> = [];
  for (let i = 0; i < all.length; i += most) found.push(all.slice(i, i + most));
  return found;
};
