import { samePosition, type Wire } from './forward.js';

export type Slice = { readonly low: Wire; readonly high: Wire };

const u = (entity: Wire) => entity.meta._u;

const reaches = (previous: Slice, slice: Slice) =>
  u(slice.low) < u(previous.high) || samePosition(slice.low, previous.high);

export const cover = (slices: ReadonlyArray<Slice>, added: Slice): Slice[] => {
  const ordered = [...slices, added].sort((left, right) =>
    u(left.low) < u(right.low) ? -1 : u(left.low) > u(right.low) ? 1 : 0,
  );
  const merged: Slice[] = [];
  for (const slice of ordered) {
    const previous = merged.at(-1);
    if (previous && reaches(previous, slice)) {
      if (u(slice.high) >= u(previous.high))
        merged[merged.length - 1] = { low: previous.low, high: slice.high };
    } else {
      merged.push(slice);
    }
  }
  return merged;
};
