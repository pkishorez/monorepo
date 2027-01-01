import { Schema } from 'effect';

export const Point = Schema.Struct({
  x: Schema.Number,
  y: Schema.Number,
  elapsed: Schema.Number,
});
export type Point = typeof Point.Type;

export function strokeMetadata(points: readonly Point[], elapsed: number) {
  return {
    kind: 'stroke',
    image: 'landscape',
    points: points.map(({ x, y, elapsed: ms }) => ({
      x,
      y,
      fraction: Math.min(1, Math.max(0, ms / Math.max(1, elapsed))),
    })),
  };
}
