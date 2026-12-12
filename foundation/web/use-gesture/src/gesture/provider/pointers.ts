import type { PointerSample } from './touch-input/index.ts';

export type Sample = {
  readonly x: number;
  readonly y: number;
  readonly t: number;
};

export type Pointer<Target> = {
  readonly id: number;
  readonly target: Target;
  readonly start: Sample;
  readonly x: number;
  readonly y: number;
  readonly dx: number;
  readonly dy: number;
  readonly end?: Sample;
};

export type Pointers<Target> = ReadonlyMap<number, Pointer<Target>>;

export const createPointers = <Target>() => {
  let pointers: Pointers<Target> = new Map();
  let zero = 0;

  const live = (id: number) => {
    const pointer = pointers.get(id);
    return pointer?.end === undefined ? pointer : undefined;
  };

  const placed = (pointer: Pointer<Target>, x: number, y: number) => ({
    ...pointer,
    x,
    y,
    dx: x - pointer.start.x,
    dy: y - pointer.start.y,
  });

  const replace = (pointer: Pointer<Target>) => {
    const next = new Map(pointers);
    next.set(pointer.id, pointer);
    pointers = next;
    return pointer;
  };

  return {
    pointers: () => pointers,
    active: () => [...pointers.values()].some((p) => p.end === undefined),
    down: (sample: PointerSample<Target>) => {
      if (live(sample.id) !== undefined) return undefined;
      if (pointers.size === 0) zero = sample.t;
      if (pointers.has(sample.id)) {
        const next = new Map(pointers);
        next.delete(sample.id);
        pointers = next;
      }
      return replace({
        id: sample.id,
        target: sample.target,
        start: { x: sample.x, y: sample.y, t: sample.t - zero },
        x: sample.x,
        y: sample.y,
        dx: 0,
        dy: 0,
      });
    },
    move: (sample: PointerSample<Target>) => {
      const pointer = live(sample.id);
      if (pointer === undefined) return undefined;
      return replace(placed(pointer, sample.x, sample.y));
    },
    up: (sample: PointerSample<Target>) => {
      const pointer = live(sample.id);
      if (pointer === undefined) return undefined;
      return replace({
        ...placed(pointer, sample.x, sample.y),
        end: { x: sample.x, y: sample.y, t: sample.t - zero },
      });
    },
    lift: (t: number) => {
      for (const pointer of pointers.values()) {
        if (pointer.end !== undefined) continue;
        replace({
          ...pointer,
          end: { x: pointer.x, y: pointer.y, t: t - zero },
        });
      }
    },
    clear: () => {
      pointers = new Map();
    },
  };
};
