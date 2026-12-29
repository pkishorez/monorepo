import * as THREE from 'three';
import { type heap, smooth } from '../kit.ts';
import { band, mound, type Spot, way } from './shapes.ts';

export type Heap = ReturnType<typeof heap>;

/** One unit of the whole set is so many metres. Everything in it has its true size. */
export const METRES = 4;

/** Where the house stands, on its own small hill. */
export const HOME = { x: -9.6, y: 3.5, z: 3.6 } as const;

export const RIVER = way(
  [
    [30, 0, -38], [15, 0, -36], [6, 0, -31], [1, 0, -22], [-0.4, 0, -14],
    [1.4, 0, -7], [0.2, 0, -1], [0.6, 0, 4.5], [3, 0, 9.5], [8, 0, 13],
  ],
  0.8,
); // prettier-ignore

/** The railway: past the station, over the river, through the hill, and home by the far side. */
export const RAILS = way([
  [-34, 0.75, 13.4], [-24, 0.75, 12.6], [-17, 0.75, 12.2], [-10, 0.75, 11.4],
  [-4.5, 0.75, 9.6], [-0.5, 0.75, 6.8], [3, 0.75, 3], [6.2, 0.75, -0.4],
  [9.6, 0.75, -3], [14, 0.75, -5.6], [18.8, 0.75, -8], [22.6, 0.8, -12],
  [21.6, 1.1, -17.6], [15.4, 1.6, -22.4], [6, 2.1, -25.4], [-5, 2.4, -27.4],
  [-18, 2.4, -29], [-40, 2.4, -30],
]); // prettier-ignore

export const TUNNEL = {
  goesIn: RAILS.near(9.2, -2.7).s,
  comesOut: RAILS.near(19.2, -8.3).s,
} as const;

/** How far a place is from the water. Under zero it is in it. */
export const shore = (x: number, z: number) => {
  const river = RIVER.near(x, z);
  const wide = 1.9 + 0.8 * smooth((z + 4) / 14);
  const lake = (Math.hypot((x - 12) / 13.5, (z - 15.5) / 6.6) - 1) * 6.6;
  const pond = river.off - wide;
  // Where the river meets the lake, the corner between them is round.
  const soft = Math.max(0, 1.6 - Math.abs(lake - pond)) / 1.6;
  return Math.min(lake, pond) - soft * soft * 0.4;
};

const HILLS = [
  // The hill with the tunnel, and its smaller neighbour.
  [14.6, -5.6, 10, 8.6, 7.6], [23, -3.4, 8, 7, 3.6],
  // Behind the town.
  [-30, -24, 14, 12, 3.4], [24, -30, 15, 11, 5.4], [-18, -46, 22, 13, 6.5],
  [6, -50, 22, 12, 5.6], [34, -46, 24, 14, 8.5], [-44, -40, 20, 16, 8],
  [-34, 2, 13, 14, 3.4],
] as const; // prettier-ignore

/** The height of the land without its water. */
const dry = (x: number, z: number) => {
  let y = 0.55 + 0.06 * Math.sin(x * 0.5 + 1) * Math.cos(z * 0.42);
  // The river has made itself a soft valley between the hills.
  const valley = z < -8 ? smooth((shore(x, z) - 0.4) / 9) : 1;
  for (const [cx, cz, rx, rz, high] of HILLS)
    y +=
      high *
      mound(x - cx, z - cz, rx, rz) *
      (cz < -10 && cz > -40 ? valley : 1);
  const away = Math.hypot((x - HOME.x) / 1.2, z - HOME.z);
  y += (HOME.y - 0.03 - y) * (1 - smooth((away - 2) / 4.2));
  const rail = RAILS.near(x, z);
  // Inside the tunnel, the hill stays as it is.
  const open =
    1 -
    smooth((rail.s - TUNNEL.goesIn - 0.3) / 0.9) *
      smooth((TUNNEL.comesOut - 0.3 - rail.s) / 0.9);
  y += (rail.y - 0.14 - y) * (1 - smooth((rail.off - 0.75) / 1.7)) * open;
  return y;
};

export const land = (x: number, z: number) => {
  const wet = shore(x, z);
  const bank = smooth((wet - 0.1) / 1.5);
  return -0.35 + (dry(x, z) + 0.35) * bank;
};
const beach = (x: number, z: number) => {
  const wet = shore(x, z);
  return wet > 2 ? -1 : 0.15 * smooth((wet + 0.35) / 0.7) - 0.05;
};

const cloth = (
  high: (x: number, z: number) => number,
  [x1, z1, x2, z2]: readonly [number, number, number, number],
  step: number,
) => {
  const [across, down] = [
    Math.round((x2 - x1) / step),
    Math.round((z2 - z1) / step),
  ];
  const shape = new THREE.PlaneGeometry(x2 - x1, z2 - z1, across, down)
    .rotateX(-Math.PI / 2)
    .translate((x1 + x2) / 2, 0, (z1 + z2) / 2);
  const at = shape.getAttribute('position');
  for (let i = 0; i < at.count; i += 1)
    at.setY(i, high(at.getX(i), at.getZ(i)));
  shape.computeVertexNormals();
  return shape;
};

/** A patch that lies on the land, with round corners. */
const patch = (
  [cx, cz]: readonly [number, number],
  [w, d]: readonly [number, number],
  turn: number,
) => {
  const [rings, around] = [8, 40];
  const shape = new THREE.CircleGeometry(1, around);
  const flat = new THREE.RingGeometry(0.001, 1, around, rings).rotateX(
    -Math.PI / 2,
  );
  shape.dispose();
  const at = flat.getAttribute('position');
  for (let i = 0; i < at.count; i += 1) {
    const [x, z] = [at.getX(i), at.getZ(i)];
    const r = Math.hypot(x, z) || 1;
    // A circle pulled towards a square.
    const [a, b] = [Math.abs(x / r), Math.abs(z / r)];
    const pull = 1 / (a ** 5 + b ** 5) ** 0.2;
    const [u, v] = [x * pull * w, z * pull * d];
    const px = cx + u * Math.cos(turn) + v * Math.sin(turn);
    const pz = cz - u * Math.sin(turn) + v * Math.cos(turn);
    at.setXYZ(i, px, land(px, pz) + (r > 0.99 ? -0.04 : 0.045), pz);
  }
  flat.computeVertexNormals();
  return flat;
};

export const FIELDS = [
  [-26, -9, 3.4, 2.6, 0.2, '#c9a45c'], [-31, -15, 3.2, 3, 0.3, '#a9ab6c'],
  [12, -16.5, 2.4, 2, -0.4, '#c9a45c'], [16, -14.5, 2, 1.7, -0.4, '#b48a66'],
  [-21, -36, 5, 3, 0.2, '#c2a363'], [-6, -38, 5, 3.2, -0.1, '#a9ab6c'],
  [17, -37, 5, 3, 0.2, '#c9a45c'],
] as const; // prettier-ignore

/** The streets, and the path from the door of home down to the station. */
export const STREETS = [
  { half: 0.75, places: [[-5, 9], [-2.7, 5], [-2.9, 0], [-3.4, -5], [-4.4, -11], [-6.4, -18], [-8.4, -25]] },
  { half: 0.7, places: [[-27, -5.6], [-19, -6.6], [-11, -7.6], [-3.6, -6.6], [1.4, -5.4], [5, -6.4], [6.4, -10.6], [7.4, -17], [10, -21]] },
  { half: 0.62, places: [[-27, -13], [-18, -13.4], [-10, -14], [-5, -13.4], [-1.9, -11.8]] },
  { half: 0.6, places: [[-28, -20.6], [-19, -21], [-11, -21], [-6.6, -19.4], [-2.4, -18.2]] },
  { half: 0.6, places: [[-15.6, -4.6], [-15, -9], [-15.6, -15], [-15, -22]] },
] as const; // prettier-ignore

export const streetWays = STREETS.map(({ half, places }) => ({
  half,
  line: way(
    places.map(([x, z]): Spot => [x, 0, z]),
    0.5,
  ),
}));

/** The land with its beaches, fields and streets. The water is the floor below. */
export const buildLand = ({ put }: Heap) => {
  put(cloth(land, [-54, -58, 54, 24], 0.36), '#8f9f74');
  put(cloth(beach, [-12, -36, 34, 24], 0.3), '#d9c39a');
  for (const [x, z, w, d, turn, colour] of FIELDS)
    put(patch([x, z], [w, d], turn), colour);
  for (const { half, line } of streetWays) {
    const over = line.points.map(({ x, z }) => {
      const wet = shore(x, z);
      // Over the river, a street arches up a little as a bridge.
      const y = Math.max(land(x, z), 0.35 + 0.55 * (1 - smooth(wet / 2.6)));
      return new THREE.Vector3(x, wet < 2.4 ? y : land(x, z), z);
    });
    put(band(over, half + 0.13, { thick: 0.3, lift: 0.05 }), '#d8cbb4');
    put(band(over, half, { thick: 0.1, lift: 0.075 }), '#b9a88f');
  }
};
