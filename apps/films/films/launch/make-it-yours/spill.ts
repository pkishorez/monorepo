import * as THREE from 'three';
import { chances, clamp, heap, model, smooth } from '../kit.ts';
import { cut } from '../leave-the-desk/shapes.ts';
import { video } from './feed.ts';
import { CHAIR, PHONE, TABLE } from './room.ts';

/** A real postcard. */
const [WIDE, TALL, THICK] = [1.14, 0.74, 0.03];

const round = (w: number, h: number, r: number) => {
  const shape = new THREE.Shape();
  shape.absarc(w / 2 - r, h / 2 - r, r, 0, Math.PI / 2, false);
  shape.absarc(-w / 2 + r, h / 2 - r, r, Math.PI / 2, Math.PI, false);
  shape.absarc(-w / 2 + r, -h / 2 + r, r, Math.PI, Math.PI * 1.5, false);
  shape.absarc(w / 2 - r, -h / 2 + r, r, -Math.PI / 2, 0, false);
  return shape;
};
/** A part of a round, as wide and high as asked, for a hill or a sun. */
const disc = (wide: number, high: number, from: number, long: number) =>
  new THREE.CircleGeometry(1, 32, from, long).scale(wide, high, 1);

/** The big shape on a card: the same four as in the feed. */
const shapeOf = (kind: number) => {
  const [w, h] = [WIDE / 2 - 0.02, TALL / 2 - 0.02];
  if (kind === 0) return disc(TALL * 0.34, TALL * 0.34, 0, Math.PI * 2);
  if (kind === 1)
    return disc(WIDE * 0.4, TALL * 0.62, 0, Math.PI).translate(0, -h, 0);
  if (kind === 2)
    return disc(WIDE * 0.5, TALL * 0.7, Math.PI, Math.PI / 2).translate(
      w,
      h,
      0,
    );
  return disc(WIDE * 0.56, TALL * 0.74, 0, Math.PI / 2).translate(-w, -h, 0);
};

/** Where the cards come to rest: on the table, the floor, the armchair. */
const places = (count: number) => {
  const chance = chances(21);
  const piles = new Map<string, number>();
  const { x, y, z } = TABLE;
  return Array.from({ length: count }, (_, i) => {
    const where = i % 8;
    let spot: [number, number, number];
    if (where < 5) {
      // On the table, but never where the phone stands.
      const side = chance() < 0.5 ? -1 : 1;
      spot = chance() < 0.35
        ? [x + (chance() - 0.5) * 3, y, z - 1.1 - chance() * 0.7]
        : [x + side * (0.95 + chance() * 3), y, z - 1.7 + chance() * 3.2];
    } else if (where === 5) {
      const [a, b] = [(chance() - 0.5) * 2.4, (chance() - 0.2) * 2.4];
      const [sin, cos] = [Math.sin(CHAIR.turn), Math.cos(CHAIR.turn)];
      spot = [CHAIR.x + a * cos + b * sin, 3.1, CHAIR.z - a * sin + b * cos];
    } else spot = [x - 7 + chance() * 11, 0.24, z - 3.4 - chance() * 6.4];
    // Only a few on top of the books.
    if (spot[1] === y && Math.hypot(spot[0] - x - 2.35, spot[2] - z + 1.1) < 1.35)
      spot = i < 48 ? [spot[0] - 0.4, y, z + 0.75 + chance() * 1.1] : i % 5 ? [x - 3.4 + chance() * 1.6, y, z + 0.9 + chance()] : [x + 2.35 + (chance() - 0.5) * 0.7, y + 0.46, z - 1.1];
    if (spot[1] < 1 && Math.hypot(spot[0] - CHAIR.x, spot[2] - CHAIR.z) < 4.4) spot = [spot[0] - 6.4, 0.24, spot[2]];
    const cell = `${Math.round(spot[0] / 1.1)} ${Math.round(spot[2] / 0.9)} ${Math.round(spot[1])}`;
    const below = piles.get(cell) ?? 0;
    piles.set(cell, below + 1);
    spot[1] += 0.05 + below * 0.045;
    return { spot, below, turn: (chance() - 0.5) * 2.6, tip: [chance() - 0.5, chance() - 0.5] as const, lag: chance() };
  }); // prettier-ignore
};

interface Path {
  readonly from: THREE.Vector3;
  readonly over: THREE.Vector3;
  readonly to: THREE.Vector3;
  readonly at: number;
  readonly lasts: number;
}

/** Where a card is on its way: quick out of the phone, and then slowly down. */
const along = ({ from, over, to }: Path, u: number, spot: THREE.Vector3) => {
  const w = 1 - (1 - u) ** 1.8;
  return spot
    .set(0, 0, 0)
    .addScaledVector(from, (1 - w) ** 2)
    .addScaledVector(over, 2 * w * (1 - w))
    .addScaledVector(to, w * w);
};
const sizeAt = (u: number) => 0.3 + 0.7 * smooth(u * 1.15);

/** How much a path comes too close to the ones before it. */
const crowded = (path: Path, others: readonly Path[]) => {
  const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];
  let sum = 0;
  for (let u = 0.1; u < 0.95; u += 0.05) {
    along(path, u, a);
    const t = path.at + u * path.lasts;
    for (const other of others) {
      const v = (t - other.at) / other.lasts;
      if (v < 0.1 || v > 1) continue;
      const apart = along(other, v, b).distanceTo(a);
      sum += Math.max(0, 0.62 * (sizeAt(u) + sizeAt(v)) - apart) ** 2;
    }
  }
  return sum;
};

/** Each card takes the freest of some ways to its place. */
const pathsTo = (spots: readonly (readonly [number, number, number])[], starts: number, lasts: number) => {
  const chance = chances(8);
  const paths: Path[] = [];
  for (const [i, spot] of spots.entries()) {
    const from = new THREE.Vector3(TABLE.x, TABLE.y + 0.1 + (0.75 + (i % 3) * 1.2) * PHONE, TABLE.z + 0.06);
    const to = new THREE.Vector3(...spot);
    const ways = Array.from({ length: 28 }, (): Path => ({
      from, to,
      over: new THREE.Vector3(
        from.x + Math.sign(to.x - from.x) * (0.9 + chance() * 3.2),
        from.y + 0.2 + chance() * 2.2,
        from.z - 2.8 + chance() * 2.3,
      ),
      // One by one at first, and then more and more.
      at: starts + lasts * ((i + 0.4) / spots.length) ** 0.62,
      lasts: 2 + chance() * 0.7,
    }));
    const free = ways.map((way) => crowded(way, paths));
    paths.push(ways[free.indexOf(Math.min(...free))]!);
  }
  return paths;
}; // prettier-ignore

/** The feed does not stop at the edge of the screen: it falls into the room like leaves. */
export const spill = (starts: number, lasts: number, back: number) =>
  model([1, 1, 1], (shop, group) => {
    const COUNT = 88;
    const all = places(COUNT);
    const paths = pathsTo(
      all.map(({ spot }) => spot),
      starts,
      lasts,
    );
    const cards = all.map((place, i) => {
      const one = new THREE.Group();
      const { ground, shape, kind, sign } = video(i);
      const pile = heap(shop, one, 0.75);
      pile.put(cut(round(WIDE, TALL, 0.09), THICK, 0.012), ground);
      pile.put(shapeOf(kind), shape, [0, 0, THICK + 0.003]);
      const play = new THREE.Shape([
        new THREE.Vector2(-0.07, -0.1),
        new THREE.Vector2(0.11, 0),
        new THREE.Vector2(-0.07, 0.1),
      ]);
      pile.put(new THREE.ShapeGeometry(play), sign, [0, 0, THICK + 0.006]);
      pile.done();
      group.add(one);
      const flat = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(
          -Math.PI / 2 + place.tip[0] * 0.09,
          place.tip[1] * 0.09,
          place.turn,
          'YXZ',
        ),
      );
      // The last one out is the first one back.
      return { ...place, one, flat, path: paths[i]!, waits: 1 - i / COUNT };
    });
    const [sway, upright] = [new THREE.Quaternion(), new THREE.Quaternion()];
    const about = new THREE.Vector3(1, 0.4, 0.2).normalize();
    return (t) => {
      group.visible = t > starts && t < back + 2.6;
      if (!group.visible) return;
      for (const { one, flat, path, lag, waits } of cards) {
        const out = clamp((t - path.at) / path.lasts);
        const home = smooth((t - back - waits * 1.1) / 1.4);
        const u = out * (1 - home);
        one.visible = out > 0 && u > 0.004;
        if (!one.visible) continue;
        along(path, u, one.position);
        const loose = Math.sin(Math.PI * u) * (1 - home);
        const lies = smooth((u - 0.18) / 0.82);
        one.quaternion.copy(upright).slerp(flat, lies);
        one.quaternion.multiply(sway.setFromAxisAngle(about, Math.sin(u * 6 + lag * 5) * 0.3 * loose));
        one.scale.setScalar(sizeAt(u));
      }
    }; // prettier-ignore
  });
