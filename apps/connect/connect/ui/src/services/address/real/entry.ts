export interface Entry {
  readonly trail: ReadonlyArray<string>;
  readonly holds: number;
}

export const depthOf = ({ trail, holds }: Entry) => trail.length + holds;

export const entryAt = ({ trail }: Entry, depth: number): Entry => ({
  trail: trail.slice(0, depth),
  holds: Math.max(0, depth - trail.length),
});

export const isSameTrail = (
  one: Pick<Entry, 'trail'>,
  other: Pick<Entry, 'trail'>,
) =>
  one.trail.length === other.trail.length &&
  one.trail.every((address, at) => address === other.trail[at]);

export const sharedDepth = (one: Entry, other: Entry) => {
  if (isSameTrail(one, other))
    return one.trail.length + Math.min(one.holds, other.holds);
  const apart = one.trail.findIndex(
    (address, at) => address !== other.trail[at],
  );
  return apart === -1 ? one.trail.length : apart;
};
