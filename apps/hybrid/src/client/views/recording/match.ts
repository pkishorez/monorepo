import type { NoteNow, Word } from '@kestack/plugin-voice';

export type Transcript = Pick<NoteNow, 'words' | 'draft'>;

export interface Shown extends Word {
  id: number;
  draft: boolean;
  turn: number;
  spelling: number;
}

const plain = (text: string) =>
  text.toLowerCase().replace(/[^\p{L}\p{N}']/gu, '') || text;
const sounds = (a: Word, b: Word) => plain(a.text) === plain(b.text);

function pairs(before: readonly Shown[], after: readonly Word[]) {
  const longest = Array.from(
    { length: before.length + 1 },
    () => new Uint16Array(after.length + 1),
  );
  for (let i = before.length - 1; i >= 0; i--)
    for (let j = after.length - 1; j >= 0; j--)
      longest[i]![j] = sounds(before[i]!, after[j]!)
        ? longest[i + 1]![j + 1]! + 1
        : Math.max(longest[i + 1]![j]!, longest[i]![j + 1]!);
  const found: [number, number][] = [];
  let i = 0;
  let j = 0;
  while (i < before.length && j < after.length) {
    if (sounds(before[i]!, after[j]!)) found.push([i++, j++]);
    else if (longest[i + 1]![j]! >= longest[i]![j + 1]!) i++;
    else j++;
  }
  return [...found, [before.length, after.length] as const];
}

export function matched(
  before: readonly Shown[],
  transcript: Transcript,
): Shown[] {
  const after = [...transcript.words, ...transcript.draft];
  let id = before.reduce((most, word) => Math.max(most, word.id), 0);
  let settled = before.findIndex((word) => word.draft);
  if (settled < 0) settled = before.length;
  settled = Math.min(settled, transcript.words.length);
  const kept = new Map<number, Shown>();
  for (let i = 0; i < settled; i++) kept.set(i, before[i]!);
  let from = settled;
  let to = settled;
  for (const [i, j] of pairs(before.slice(settled), after.slice(settled))) {
    const replaced = Math.min(settled + i - from, settled + j - to);
    for (let k = 0; k < replaced; k++) kept.set(to + k, before[from + k]!);
    if (before[settled + i]) kept.set(settled + j, before[settled + i]!);
    from = settled + i + 1;
    to = settled + j + 1;
  }
  let arriving = 0;
  let settling = 0;
  return after.map((word, i) => {
    const draft = i >= transcript.words.length;
    const old = kept.get(i);
    if (!old)
      return { ...word, draft, id: ++id, turn: arriving++, spelling: 0 };
    if (
      old.text === word.text &&
      old.atMs === word.atMs &&
      old.endMs === word.endMs &&
      old.draft === draft
    )
      return old;
    return {
      ...word,
      draft,
      id: old.id,
      turn: old.draft && !draft ? settling++ : 0,
      spelling: sounds(old, word) ? old.spelling : old.spelling + 1,
    };
  });
}
