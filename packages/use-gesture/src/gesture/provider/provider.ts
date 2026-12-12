import {
  type Direction,
  type Directions,
  directionOf,
  SLOP,
  wants,
} from './touch-input/direction/index.ts';
import { createPointers, type Pointer, type Pointers } from './pointers.ts';
import type { PointerSink, ZoneTree } from './touch-input/index.ts';

export type { Pointer, Pointers } from './pointers.ts';

export type GestureEnd = {
  readonly interrupted: boolean;
  readonly preventClick: () => void;
};

export type GestureListener<Target> = {
  readonly enabled: () => boolean;
  readonly start: (pointers: Pointers<Target>) => void;
  readonly pointer: (
    pointer: Pointer<Target>,
    pointers: Pointers<Target>,
  ) => void;
  readonly move?: (
    pointer: Pointer<Target>,
    pointers: Pointers<Target>,
  ) => void;
  readonly end: (pointers: Pointers<Target>, end: GestureEnd) => void;
  readonly captures?: (
    point: { readonly x: number; readonly y: number },
    pointers: Pointers<Target>,
  ) => boolean;
  readonly guardsEdge?: () => 'left' | 'right' | undefined;
  readonly directions?: (pointers: Pointers<Target>) => Directions | undefined;
  readonly acts?: () => boolean;
  readonly direction?: (direction: Direction) => void;
};

export const createGestureProvider = <Zone, Target>(
  tree: ZoneTree<Zone, Target>,
) => {
  type Listener = GestureListener<Target>;
  type Taking = { readonly zone: Zone; readonly listener: Listener };

  const zones = new Set<Zone>();
  const listeners = new Map<Zone, Set<Listener>>();
  const fingers = createPointers<Target>();
  let taking: ReadonlyArray<Taking> = [];
  let settled = false;
  let direction: Direction | undefined;

  const hearing = (target: Target) => {
    const heard: Array<Zone> = [];
    let zone = tree.zoneOf(target);
    while (zone !== null && zones.has(zone)) {
      heard.push(zone);
      if (tree.trapped(zone)) break;
      zone = tree.parentOf(zone);
    }
    return heard;
  };

  const finish = (interrupted: boolean) => {
    const pointers = fingers.pointers();
    let prevented = false;
    const end = { interrupted, preventClick: () => (prevented = true) };
    for (const { listener } of taking) listener.end(pointers, end);
    taking = [];
    settled = false;
    direction = undefined;
    fingers.clear();
    return prevented;
  };

  const pick = (way: Direction | undefined) => {
    const pointers = fingers.pointers();
    const [first] = pointers.values();
    if (first === undefined) return undefined;
    const capturing = taking.find(
      ({ listener }) => listener.captures?.(first.start, pointers) === true,
    );
    if (capturing) return { zone: capturing.zone, how: 'captures' as const };
    const wanting = taking.find(({ listener }) =>
      wants(listener.directions?.(pointers), way),
    );
    if (wanting) return { zone: wanting.zone, how: 'directions' as const };
    return undefined;
  };

  const settle = (way: Direction | undefined) => {
    if (settled || !fingers.active()) return;
    settled = true;
    direction = way;
    const taker = pick(way);
    const dropped = taking.filter(
      ({ zone, listener }) =>
        taker !== undefined &&
        zone !== taker.zone &&
        listener.acts?.() === true,
    );
    const pointers = fingers.pointers();
    const told = taking.filter(
      (entry) =>
        !dropped.includes(entry) ||
        !wants(entry.listener.directions?.(pointers), way),
    );
    if (way !== undefined) {
      for (const { listener } of told) listener.direction?.(way);
    }
    taking = taking.filter((entry) => !dropped.includes(entry));
    const end = { interrupted: true, preventClick: () => {} };
    for (const { listener } of dropped) listener.end(fingers.pointers(), end);
  };

  const sink: PointerSink<Target, Zone> = {
    active: fingers.active,
    down: (sample) => {
      const starting = !fingers.active();
      if (starting) {
        const heard = hearing(sample.target);
        if (heard.length === 0) return false;
        taking = heard
          .flatMap((zone) =>
            [...(listeners.get(zone) ?? [])].map((listener) => ({
              zone,
              listener,
            })),
          )
          .filter(({ listener }) => listener.enabled());
      } else {
        const zone = tree.zoneOf(sample.target);
        if (zone !== null && !zones.has(zone)) return false;
      }
      const pointer = fingers.down(sample);
      if (pointer === undefined) return false;
      if (starting) {
        for (const { listener } of taking) listener.start(fingers.pointers());
      }
      for (const { listener } of taking) {
        listener.pointer(pointer, fingers.pointers());
      }
      return true;
    },
    move: (sample) => {
      const pointer = fingers.move(sample);
      if (pointer === undefined) return;
      for (const { listener } of taking) {
        listener.move?.(pointer, fingers.pointers());
      }
      if (settled || sample.undecided) return;
      if (Math.hypot(pointer.dx, pointer.dy) >= SLOP) {
        settle(directionOf(pointer.dx, pointer.dy));
      }
    },
    up: (sample) => {
      const pointer = fingers.up(sample);
      if (pointer === undefined) return false;
      for (const { listener } of taking) {
        listener.pointer(pointer, fingers.pointers());
      }
      return fingers.active() ? true : finish(false);
    },
    direction: () => direction,
    pick,
    settle,
    claimsEdge: (point, inward) => {
      const pointers = fingers.pointers();
      return taking.some(
        ({ listener }) =>
          listener.guardsEdge?.() === (inward === 'right' ? 'left' : 'right') ||
          listener.captures?.(point, pointers) === true ||
          wants(listener.directions?.(pointers), inward),
      );
    },
    cancelAll: (t) => {
      if (!fingers.active()) return;
      fingers.lift(t);
      finish(true);
    },
  };

  return {
    sink,
    addZone: (zone: Zone) => {
      zones.add(zone);
      return () => {
        zones.delete(zone);
      };
    },
    addGesture: (zone: Zone, listener: Listener) => {
      const own = listeners.get(zone) ?? new Set();
      own.add(listener);
      listeners.set(zone, own);
      return () => {
        own.delete(listener);
        if (own.size === 0) listeners.delete(zone);
        taking = taking.filter((other) => other.listener !== listener);
      };
    },
  };
};

export type GestureProvider<Zone, Target> = ReturnType<
  typeof createGestureProvider<Zone, Target>
>;
