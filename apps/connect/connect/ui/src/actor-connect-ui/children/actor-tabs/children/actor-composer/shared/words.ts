import type { Word } from '@kestack/plugin-voice';

export const joined = (...parts: ReadonlyArray<string>) =>
  parts
    .map((part) => part.trim())
    .filter((part) => part !== '')
    .join(' ');

export const textOf = (words: ReadonlyArray<Word>) =>
  joined(...words.map(({ text }) => text));
