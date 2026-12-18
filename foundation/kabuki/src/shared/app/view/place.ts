/**
 * Where something is on its surface, in the surface's own unit: px on a web
 * page, cells in a terminal.
 */
export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** One drawing of an Instance, as its renderer knows it. */
export interface Place {
  /** Where it is now; none while it draws nothing. */
  readonly boxes: () => ReadonlyArray<Box>;
  /** Brings it into sight. */
  readonly reveal: () => void;
}

const places = new WeakMap<object, Set<Place>>();

export const placed = (instance: object, place: Place): (() => void) => {
  const mine = places.get(instance) ?? new Set();
  places.set(instance, mine.add(place));
  return () => void mine.delete(place);
};

/**
 * Every Place an Instance is drawn at now, in the order they appeared: none
 * when nothing draws it, or its renderer does not say.
 */
export const placesOf = (instance: object): ReadonlyArray<Place> => [
  ...(places.get(instance) ?? []),
];
