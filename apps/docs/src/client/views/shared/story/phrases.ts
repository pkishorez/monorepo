import type { Line } from './film.ts';

const LONGEST = 46;
const SHORTEST = 18;
const JOINS =
  /^(and|or|but|so|as|that|which|until|because|beside|such|with|for|in|to|from|when|before)$/;

export interface Word {
  readonly text: string;
  readonly key: string;
  readonly at: number;
  readonly isKey: boolean;
}

export const wordsIn = ({ text, times }: Line): readonly Word[] => {
  let isMarked = false;
  return text.split(' ').map((written, i) => {
    if (written.startsWith('*')) isMarked = true;
    const isKey = isMarked;
    if (written.slice(1).includes('*')) isMarked = false;
    return {
      text: written.replaceAll('*', '').replaceAll("'", '’'),
      key: written.toLowerCase().replaceAll(/[^a-z0-9]/g, ''),
      at: times[i]!,
      isKey,
    };
  });
};

const roughness = (last: Word, next: Word | undefined) => {
  if (!next || /[.?!]$/.test(last.text)) return 0;
  if (/[,:]$/.test(last.text)) return 0.12;
  return JOINS.test(next.key) ? 0.4 : 1;
};

const cost = (words: readonly Word[], next: Word | undefined) => {
  const long = words.reduce((sum, { text }) => sum + text.length + 1, -1);
  if (long > LONGEST) return Infinity;
  const short = Math.max(0, SHORTEST - long) / SHORTEST;
  const ends = words.slice(0, -1).filter(({ text }) => /[.?!]$/.test(text));
  return 0.15 + short ** 2 + ends.length * 0.6 + roughness(words.at(-1)!, next);
};

export const phrasesIn = (line: Line): readonly (readonly Word[])[] => {
  const words = wordsIn(line);
  const best = [{ total: 0, from: 0 }];
  for (let end = 1; end <= words.length; end += 1) {
    best[end] = { total: Infinity, from: end - 1 };
    for (let from = end - 1; from >= 0; from -= 1) {
      const own = cost(words.slice(from, end), words[end]);
      if (own === Infinity) break;
      const total = best[from]!.total + own;
      if (total < best[end]!.total) best[end] = { total, from };
    }
  }
  const phrases: (readonly Word[])[] = [];
  for (let end = words.length; end > 0; end = best[end]!.from)
    phrases.unshift(words.slice(best[end]!.from, end));
  return phrases;
};
