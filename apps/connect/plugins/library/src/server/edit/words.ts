export interface Range {
  readonly start: number;
  readonly end: number;
}

export interface Word {
  readonly text: string;
  readonly start: number;
  readonly end: number;
}

export interface Sentence {
  readonly n: number;
  readonly start: number;
  readonly end: number;
  readonly text: string;
  readonly from: number;
  readonly to: number;
}

export interface Trimmed {
  readonly n: number;
  readonly start: number;
  readonly end: number;
  readonly text: string;
  readonly original: number;
}

const SENTENCE_GAP = 1.5;

const SENTENCE_WORDS = 40;

const FILLERS = new Set([
  'um',
  'uh',
  'uhm',
  'er',
  'erm',
  'ah',
  'hm',
  'm',
  'mhm',
]);

export const isFiller = (text: string): boolean =>
  FILLERS.has(
    text
      .toLowerCase()
      .replace(/[^a-z]/g, '')
      .replace(/(.)\1+/g, '$1'),
  );

const endsSentence = (text: string) => /[.?!]["'”’)\]]*$/.test(text);

export const sentences = (words: ReadonlyArray<Word>): Array<Sentence> => {
  const found: Array<Sentence> = [];
  let from = 0;
  for (let i = 0; i < words.length; i++) {
    const word = words[i]!;
    const next = words[i + 1];
    if (
      next === undefined ||
      endsSentence(word.text) ||
      next.start - word.end > SENTENCE_GAP ||
      i - from + 1 >= SENTENCE_WORDS
    ) {
      found.push({
        n: found.length + 1,
        start: words[from]!.start,
        end: word.end,
        text: words
          .slice(from, i + 1)
          .map((each) => each.text)
          .join(' '),
        from,
        to: i,
      });
      from = i + 1;
    }
  }
  return found;
};

export const shortTime = (kept: ReadonlyArray<Range>) => {
  const before: Array<number> = [];
  let total = 0;
  for (const range of kept) {
    before.push(total);
    total += range.end - range.start;
  }
  return (time: number): number => {
    let low = 0;
    let high = kept.length - 1;
    let found = -1;
    while (low <= high) {
      const middle = (low + high) >> 1;
      if (kept[middle]!.start <= time) {
        found = middle;
        low = middle + 1;
      } else high = middle - 1;
    }
    if (found === -1) return 0;
    const range = kept[found]!;
    return before[found]! + Math.min(time, range.end) - range.start;
  };
};

export const inside = (kept: ReadonlyArray<Range>, time: number) => {
  let low = 0;
  let high = kept.length - 1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    const range = kept[middle]!;
    if (time < range.start) high = middle - 1;
    else if (time >= range.end) low = middle + 1;
    else return true;
  }
  return false;
};

export const trimmed = (
  words: ReadonlyArray<Word>,
  all: ReadonlyArray<Sentence>,
  kept: ReadonlyArray<Range>,
): Array<Trimmed> => {
  const map = shortTime(kept);
  const found: Array<Trimmed> = [];
  for (const sentence of all) {
    const stay = words
      .slice(sentence.from, sentence.to + 1)
      .filter(
        (word) =>
          !isFiller(word.text) && inside(kept, (word.start + word.end) / 2),
      );
    const first = stay[0];
    const last = stay.at(-1);
    if (first === undefined || last === undefined) continue;
    found.push({
      n: found.length + 1,
      start: map(first.start),
      end: map(last.end),
      text: stay.map((word) => word.text).join(' '),
      original: first.start,
    });
  }
  return found;
};

const COMMON = new Set(
  'the be to of and a in that have i it for not on with he as you do at this but his by from they we say her she or an will my one all would there their what so up out if about who get which go me when make can like time no just him know take people into year your good some could them see other than then now look only come its over think also back after use two how our work first well way even new want because any these give day most us is are was were has had been am'.split(
    ' ',
  ),
);

export const soundsEnglish = (words: ReadonlyArray<Word>): boolean => {
  if (words.length < 20) return true;
  const plain = words.map((word) =>
    word.text.toLowerCase().replace(/[^a-z']/g, ''),
  );
  const common = plain.filter((word) => COMMON.has(word)).length;
  return common / words.length >= 0.18;
};
