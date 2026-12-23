import type { Word } from '../../services/speech/contract/index.ts';

export type { Word };

export interface Range {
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
