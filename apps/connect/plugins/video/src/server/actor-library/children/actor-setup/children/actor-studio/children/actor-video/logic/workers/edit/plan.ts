import type {
  CutKind,
  Range,
  Removed,
  Strength,
} from '../../../../../../../../../../../contract/index.ts';
import { isFiller, type Sentence, type Word } from './words.ts';

export interface Cut {
  readonly from: number;
  readonly to: number;
  readonly kind: 'ad' | 'ask' | 'filler-talk';
  readonly reason: string;
}

export interface Gone {
  readonly start: number;
  readonly end: number;
  readonly kind: CutKind;
  readonly reason?: string;
  readonly text?: string;
}

export interface Plan {
  readonly fps: number;
  readonly origin: number;
  readonly duration: number;
  readonly length: number;
  readonly kept: ReadonlyArray<Range>;
  readonly removed: ReadonlyArray<Gone>;
  readonly cuts: ReadonlyArray<Cut>;
}

export interface PlanInput {
  readonly words: ReadonlyArray<Word>;
  readonly sentences: ReadonlyArray<Sentence>;
  readonly cuts: ReadonlyArray<Cut>;
  readonly silences: ReadonlyArray<Range>;
  readonly strength: Strength;
  readonly duration: number;
  readonly fps: number;
  readonly origin: number;
}

export const PAUSE_LIMITS: Record<Strength, number> = {
  light: 0.8,
  normal: 0.5,
  heavy: 0.3,
};

export const PADDING = 0.12;

export const SHORTEST = 0.3;

export const SMALLEST_CUT = 0.1;

const JOIN_ACROSS = 1;

const covered = (
  silences: ReadonlyArray<Range>,
  start: number,
  end: number,
) => {
  let total = 0;
  for (const silence of silences) {
    const overlap = Math.min(end, silence.end) - Math.max(start, silence.start);
    if (overlap > 0) total += overlap;
  }
  return total;
};

interface Mark {
  start: number;
  end: number;
  kind: CutKind;
  reason?: string;
  text?: string;
}

const ownersOf = (input: PlanInput): Array<Cut | 'filler' | null> => {
  const removedBy: Array<Cut | 'filler' | null> = input.words.map((word) =>
    isFiller(word.text) ? 'filler' : null,
  );
  for (const cut of input.cuts)
    for (let n = cut.from; n <= cut.to; n++) {
      const sentence = input.sentences[n - 1];
      if (sentence === undefined) continue;
      for (let i = sentence.from; i <= sentence.to; i++) removedBy[i] = cut;
    }
  return removedBy;
};

const marks = (
  input: PlanInput,
  removedBy: ReadonlyArray<Cut | 'filler' | null>,
): Array<Mark> => {
  const { words, duration } = input;
  const found: Array<Mark> = [];
  const add = (mark: Mark) => {
    if (mark.end - mark.start >= SMALLEST_CUT) found.push(mark);
  };
  const limit = PAUSE_LIMITS[input.strength];
  let previous: number | null = null;
  for (let i = 0; i <= words.length; i++) {
    if (i < words.length && removedBy[i] !== null) continue;
    const before = previous === null ? null : words[previous]!;
    const after = i < words.length ? words[i]! : null;
    const gapStart = before?.end ?? 0;
    const gapEnd = after?.start ?? duration;
    const start = before === null ? 0 : gapStart + PADDING;
    const end = after === null ? duration : gapEnd - PADDING;
    const between = removedBy.slice((previous ?? -1) + 1, i);
    if (between.length > 0) {
      const claude = new Map<Cut, number>();
      for (const by of between)
        if (by !== null && by !== 'filler')
          claude.set(by, (claude.get(by) ?? 0) + 1);
      const top = [...claude].sort((a, b) => b[1] - a[1])[0]?.[0];
      const text = words
        .slice((previous ?? -1) + 1, i)
        .map((word) => word.text)
        .join(' ');
      add(
        top === undefined
          ? { start, end, kind: 'fillers', text }
          : { start, end, kind: top.kind, reason: top.reason, text },
      );
    } else if (gapEnd > gapStart) {
      const length = gapEnd - gapStart;
      const silent = covered(input.silences, gapStart, gapEnd) >= length / 2;
      if (length > (silent ? limit : SHORTEST))
        add({ start, end, kind: silent ? 'silence' : 'fillers' });
    }
    previous = i;
  }
  return found;
};

const complement = (
  ranges: ReadonlyArray<Range>,
  start: number,
  end: number,
): Array<Range> => {
  const found: Array<Range> = [];
  let at = start;
  for (const range of ranges) {
    if (range.start > at) found.push({ start: at, end: range.start });
    at = Math.max(at, range.end);
  }
  if (end > at) found.push({ start: at, end });
  return found;
};

const joinShort = (gone: Array<Mark>, duration: number): Array<Mark> => {
  const result = [...gone];
  for (;;) {
    const kept = complement(result, 0, duration);
    const short = kept.findIndex((range) => range.end - range.start < SHORTEST);
    if (short === -1) return result;
    const piece = kept[short]!;
    const left = result.findIndex((mark) => mark.end === piece.start);
    const right = result.findIndex((mark) => mark.start === piece.end);
    const joinable = (index: number) => {
      const mark = result[index];
      return (
        mark !== undefined &&
        (mark.kind === 'silence' || mark.kind === 'fillers') &&
        mark.end - mark.start <= JOIN_ACROSS
      );
    };
    const sizes = [left, right]
      .filter(joinable)
      .sort(
        (a, b) =>
          result[a]!.end -
          result[a]!.start -
          (result[b]!.end - result[b]!.start),
      );
    const across = sizes[0];
    if (across !== undefined) {
      result.splice(across, 1);
      continue;
    }
    if (left !== -1 && right !== -1) {
      const [a, b] = [result[left]!, result[right]!];
      const keep = a.end - a.start >= b.end - b.start ? a : b;
      result.splice(left, 2, { ...keep, start: a.start, end: b.end });
    } else if (left !== -1) result[left] = { ...result[left]!, end: piece.end };
    else if (right !== -1)
      result[right] = { ...result[right]!, start: piece.start };
    else result.push({ start: piece.start, end: piece.end, kind: 'fillers' });
  }
};

export const snap = (
  kept: ReadonlyArray<Range>,
  fps: number,
  origin: number,
  duration: number,
): Array<Range> => {
  const last = Math.floor((duration - origin) * fps + 1e-6);
  const frame = (time: number) =>
    Math.min(last, Math.max(0, Math.round((time - origin) * fps)));
  const found: Array<[number, number]> = [];
  for (const range of kept) {
    const start = frame(range.start);
    const end = frame(range.end);
    if (end <= start) continue;
    const previous = found[found.length - 1];
    if (previous !== undefined && start <= previous[1])
      previous[1] = Math.max(previous[1], end);
    else found.push([start, end]);
  }
  return found.map(([start, end]) => ({
    start: origin + start / fps,
    end: origin + end / fps,
  }));
};

const byMarks = (gap: Range, gone: ReadonlyArray<Mark>): Gone => {
  const overlap = new Map<CutKind, { seconds: number; marks: Array<Mark> }>();
  for (const mark of gone) {
    const seconds =
      Math.min(gap.end, mark.end) - Math.max(gap.start, mark.start);
    if (seconds <= 0) continue;
    const entry = overlap.get(mark.kind) ?? { seconds: 0, marks: [] };
    entry.seconds += seconds;
    entry.marks.push(mark);
    overlap.set(mark.kind, entry);
  }
  const top = [...overlap].sort((a, b) => b[1].seconds - a[1].seconds)[0];
  if (top === undefined) return { ...gap, kind: 'fillers' };
  const [kind, { marks: by }] = top;
  const text = by
    .map((mark) => mark.text)
    .filter((t) => t !== undefined && t !== '')
    .join(' ');
  return { ...gap, kind, ...(text === '' ? {} : { text }) };
};

interface Stretch {
  readonly cut: Cut;
  start: number;
  end: number;
  readonly words: Array<string>;
}

const textOf = (words: ReadonlyArray<string>) =>
  words.length === 0 ? {} : { text: words.join(' ') };

const byClaude = (
  gap: Range,
  stretches: ReadonlyArray<Stretch>,
  input: PlanInput,
): Array<Gone> => {
  const limit = PAUSE_LIMITS[input.strength];
  const between = (start: number, end: number): Gone | null => {
    const length = end - start;
    if (length <= 0) return null;
    const silent = covered(input.silences, start, end) >= length / 2;
    if (length <= (silent ? limit : SHORTEST)) return null;
    const words = input.words
      .filter((word) => {
        const middle = (word.start + word.end) / 2;
        return middle >= start && middle < end;
      })
      .map((word) => word.text);
    return {
      start,
      end,
      kind: silent ? 'silence' : 'fillers',
      ...textOf(words),
    };
  };
  const found: Array<Gone> = [];
  const parts = stretches.map((stretch) => ({ ...stretch }));
  const lead = between(gap.start, parts[0]!.start);
  if (lead === null) parts[0]!.start = gap.start;
  else found.push(lead);
  for (const [index, part] of parts.entries()) {
    const next = parts[index + 1];
    const rest = between(part.end, next?.start ?? gap.end);
    if (rest === null && next === undefined) part.end = gap.end;
    else if (rest === null && next !== undefined) {
      const at = Math.min(
        next.end,
        Math.max(part.start, (part.end + next.start) / 2),
      );
      part.end = at;
      next.start = at;
    }
    const { start, end, cut, words } = part;
    found.push({
      start,
      end,
      kind: cut.kind,
      reason: cut.reason,
      ...textOf(words),
    });
    if (rest !== null) found.push(rest);
  }
  return found;
};

const label = (
  gaps: ReadonlyArray<Range>,
  gone: ReadonlyArray<Mark>,
  input: PlanInput,
  owners: ReadonlyArray<Cut | 'filler' | null>,
): Array<Gone> =>
  gaps.flatMap((gap) => {
    const stretches: Array<Stretch> = [];
    for (const [i, word] of input.words.entries()) {
      const owner = owners[i];
      if (owner === null || owner === 'filler' || owner === undefined) continue;
      if (word.end <= gap.start || word.start >= gap.end) continue;
      const start = Math.max(gap.start, word.start);
      const end = Math.min(gap.end, word.end);
      const last = stretches[stretches.length - 1];
      if (last?.cut === owner) {
        last.end = Math.max(last.end, end);
        last.words.push(word.text);
      } else stretches.push({ cut: owner, start, end, words: [word.text] });
    }
    return stretches.length === 0
      ? [byMarks(gap, gone)]
      : byClaude(gap, stretches, input);
  });

export const plan = (input: PlanInput): Plan => {
  const { duration, fps, origin } = input;
  const owners = ownersOf(input);
  const gone = joinShort(marks(input, owners), duration);
  const kept = snap(complement(gone, 0, duration), fps, origin, duration);
  const gaps = complement(kept, 0, duration).filter(
    (gap) => gap.end - gap.start >= 0.5 / fps,
  );
  return {
    fps,
    origin,
    duration,
    length: kept.reduce((sum, range) => sum + range.end - range.start, 0),
    kept,
    removed: label(gaps, gone, input, owners),
    cuts: input.cuts,
  };
};

export const totals = (removed: ReadonlyArray<Gone>): Removed => {
  const sum = { silence: 0, fillers: 0, ads: 0, fillerTalk: 0 };
  for (const gone of removed) {
    const seconds = gone.end - gone.start;
    if (gone.kind === 'silence') sum.silence += seconds;
    else if (gone.kind === 'fillers') sum.fillers += seconds;
    else if (gone.kind === 'filler-talk') sum.fillerTalk += seconds;
    else sum.ads += seconds;
  }
  return sum;
};
