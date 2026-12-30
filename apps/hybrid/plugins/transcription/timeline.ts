import { Schema } from 'effect';
import type { Marker } from '../audio-recorder/index.ts';

export const Word = Schema.Struct({
  text: Schema.String,
  atMs: Schema.Number,
  endMs: Schema.NullOr(Schema.Number),
});
export interface Chunk {
  text: string;
  timestamp: [number, number | null];
}
export function words(
  chunks: Chunk[],
  offset: number,
  duration: number,
): Word[] {
  const time = (seconds: number) =>
    offset + Math.max(0, Math.min(duration, Math.round(seconds * 1000)));
  return chunks.flatMap(({ text, timestamp: [start, end] }) =>
    Number.isFinite(start) && text.trim()
      ? [
          {
            text: text.trim(),
            atMs: time(start),
            endMs: end === null ? null : time(Math.max(start, end)),
          },
        ]
      : [],
  );
}

export const timeline = (words: readonly Word[], markers: readonly Marker[]) =>
  [
    ...markers.map((marker) => ({ _tag: 'Marker' as const, ...marker })),
    ...words.map((word) => ({ _tag: 'Word' as const, ...word })),
  ].sort((a, b) => a.atMs - b.atMs);
export type Word = typeof Word.Type;
