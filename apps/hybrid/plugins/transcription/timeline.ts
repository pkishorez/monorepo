import { Schema } from 'effect';
import type { Marker } from '../audio-recorder/index.ts';

export const Word = Schema.Struct({
  text: Schema.String,
  atMs: Schema.Number,
  endMs: Schema.Number,
});
export type Word = typeof Word.Type;
export const Transcript = Schema.Struct({
  frames: Schema.Number,
  words: Schema.Array(Word),
  draft: Schema.Array(Word),
  heard: Schema.Number,
});
export type Transcript = typeof Transcript.Type;
export const EMPTY: Transcript = { frames: 0, words: [], draft: [], heard: 0 };

export const timeline = (words: readonly Word[], markers: readonly Marker[]) =>
  [
    ...markers.map((marker) => ({ _tag: 'Marker' as const, ...marker })),
    ...words.map((word) => ({ _tag: 'Word' as const, ...word })),
  ].sort((a, b) => a.atMs - b.atMs);

export const overlaps = (word: Word, range: { atMs: number; endMs: number }) =>
  word.atMs < range.endMs && word.endMs > range.atMs;
