export interface Line {
  readonly says: string;
  readonly words: readonly string[];
  readonly cues: ReadonlyMap<string, number>;
}

const MARK = /\[([^\]|]+)(?:\|([^\]]+))?\]/g;
const wordsIn = (text: string) => text.split(' ').filter(Boolean);

export const readLine = (written: string): Line => {
  const cues = new Map<string, number>();
  for (const mark of written.matchAll(MARK)) {
    const before = written.slice(0, mark.index).replace(MARK, '$1');
    cues.set(mark[2] ?? mark[1] ?? '', wordsIn(before).length);
  }
  const says = written.replace(MARK, '$1');
  return { says, words: wordsIn(says), cues };
};
