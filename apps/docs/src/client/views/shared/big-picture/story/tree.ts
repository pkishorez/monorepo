import type { Placed } from './topic.ts';

interface Shape {
  readonly left: readonly number[];
  readonly right: readonly number[];
  readonly middles: ReadonlyMap<Placed, number>;
}

interface Room {
  readonly width: (one: Placed) => number;
  readonly below: (one: Placed) => readonly Placed[];
  readonly gap: number;
}

export const middlesIn = (
  root: Placed,
  room: Room,
): ReadonlyMap<Placed, number> => {
  const shapeUnder = (one: Placed): Shape => {
    const placed: { readonly middle: number; readonly shape: Shape }[] = [];
    const edge: number[] = [];
    for (const child of room.below(one)) {
      const shape = shapeUnder(child);
      const needed = shape.left.flatMap((left, depth) => {
        const taken = edge[depth];
        return taken === undefined ? [] : [taken + room.gap - left];
      });
      const middle = needed.length > 0 ? Math.max(...needed) : 0;
      shape.right.forEach((right, depth) => {
        edge[depth] = Math.max(edge[depth] ?? -Infinity, right + middle);
      });
      placed.push({ middle, shape });
    }
    const half = room.width(one) / 2;
    const centre =
      ((placed[0]?.middle ?? 0) + (placed.at(-1)?.middle ?? 0)) / 2;
    const left = [-half];
    const right = [half];
    const middles = new Map([[one, 0]]);
    for (const { middle, shape } of placed) {
      const by = middle - centre;
      shape.left.forEach((x, depth) => {
        left[depth + 1] = Math.min(left[depth + 1] ?? Infinity, x + by);
      });
      shape.right.forEach((x, depth) => {
        right[depth + 1] = Math.max(right[depth + 1] ?? -Infinity, x + by);
      });
      for (const [each, x] of shape.middles) middles.set(each, x + by);
    }
    return { left, right, middles };
  };
  return shapeUnder(root).middles;
};
