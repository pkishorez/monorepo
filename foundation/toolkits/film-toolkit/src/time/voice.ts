export interface Recording {
  readonly file: string;
  readonly seconds: number;
  readonly words?: readonly number[];
}

export type Recordings = Readonly<Record<string, Recording>>;

const PER_LETTER = 0.07;

export const guessSeconds = (text: string) => 0.3 + text.length * PER_LETTER;

const plain = (word: string) =>
  word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

export const wordStart = (
  text: string,
  { seconds, words }: Pick<Recording, 'seconds' | 'words'>,
  word: string,
  time = 1,
) => {
  const all = text.split(/\s+/);
  const found = all.flatMap((one, i) =>
    plain(one) === plain(word) ? [i] : [],
  );
  const at = found[time - 1];
  if (at === undefined)
    throw new Error(`"${text}" does not say "${word}" ${time} times`);
  return (
    words?.[at] ??
    (seconds * all.slice(0, at).join(' ').length) / Math.max(1, text.length)
  );
};
