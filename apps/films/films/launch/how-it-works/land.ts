import * as THREE from 'three';
import { type heap, smooth } from '../kit.ts';
import { band, mound, way } from '../leave-the-desk/shapes.ts';

export type Heap = ReturnType<typeof heap>;

/** One unit is 4 metres. The floors of the two rooms with a computer in them, one on each side of the river. */
export const HOME = { x: -8.6, y: 1.75, z: 3.4 } as const;
export const STUDIO = { x: 8.4, y: 1.5, z: 2 } as const;
export const BRIDGE = { x: 0.5, y: 0.75, z: -6.6 } as const;
/** Far away, where other people's computers are. */
export const SERVERS = { x: -23.5, y: 5, z: -80 } as const;

const RIVER = way(
  [
    [14, 0, -76], [4, 0, -54], [9, 0, -40], [4, 0, -28], [-1, 0, -18],
    [-0.4, 0, -11], [0.9, 0, -5], [0.2, 0, 1], [-0.6, 0, 7], [1, 0, 14], [3, 0, 24],
  ],
  0.8,
); // prettier-ignore

/** How far a place is from the water. Under zero it is in it. */
export const shore = (x: number, z: number) =>
  RIVER.near(x, z).off -
  (1.8 + 1.1 * smooth((z + 8) / 18)) -
  0.18 * Math.sin(z * 0.6 + (x > 0 ? 0 : 2));

const HILLS = [
  [-27, -14, 13, 14, 5], [27, -16, 14, 15, 7], [-34, -56, 26, 14, 2.4], [14, -58, 26, 15, 8.5],
  [46, -46, 28, 20, 12], [-52, -40, 22, 20, 9], [-24, 6, 9, 11, 2.2], [25, 5, 10, 11, 2.4], [14, -92, 40, 16, 12],
] as const; // prettier-ignore

/** Flat ground for a building, with a soft edge. */
const LOTS = [
  [HOME.x + 0.3, HOME.z + 0.3, 2.3, 1.7, HOME.y - 0.06], [STUDIO.x + 0.25, STUDIO.z + 0.2, 2.6, 1.9, STUDIO.y - 0.1],
  [SERVERS.x + 6, SERVERS.z, 22, 9, SERVERS.y - 0.3],
] as const; // prettier-ignore

/** The height of the land. */
export const land = (x: number, z: number) => {
  const wet = shore(x, z);
  let y = 0.75 + 0.08 * Math.sin(x * 0.4 + 1) * Math.cos(z * 0.37);
  for (const [cx, cz, rx, rz, high] of HILLS)
    y += high * mound(x - cx, z - cz, rx, rz) * smooth((wet - 1) / 9);
  for (const [cx, cz, rx, rz, high] of LOTS) {
    const away = Math.hypot((x - cx) / rx, (z - cz) / rz);
    y += (high - y) * (1 - smooth((away - 0.9) / 1.3));
  }
  return -0.35 + (y + 0.35) * smooth((wet - 0.05) / 1.6);
};

const beach = (x: number, z: number) => {
  const wet = shore(x, z);
  return wet > 1.6 ? -1 : 0.12 * smooth((wet + 0.3) / 0.6) - 0.04;
};

const cloth = (
  high: (x: number, z: number) => number,
  [x1, z1, x2, z2]: readonly [number, number, number, number],
  step: number,
) => {
  const shape = new THREE.PlaneGeometry(
    x2 - x1,
    z2 - z1,
    Math.round((x2 - x1) / step),
    Math.round((z2 - z1) / step),
  )
    .rotateX(-Math.PI / 2)
    .translate((x1 + x2) / 2, 0, (z1 + z2) / 2);
  const at = shape.getAttribute('position');
  for (let i = 0; i < at.count; i += 1)
    at.setY(i, high(at.getX(i), at.getZ(i)));
  shape.computeVertexNormals();
  return shape;
};

const road = (...places: readonly (readonly [number, number])[]) =>
  way(
    places.map(([x, z]) => [x, 0, z] as const),
    0.25,
  );

/** Sand paths: from both doors to the bridge, and the streets of the town. */
export const PATHS = [
  road([HOME.x + 0.78, HOME.z + 0.45], [HOME.x + 0.95, HOME.z + 1.1], [-5.6, 4.1], [-4.4, 1.6], [-4.2, -2], [-3.4, -5.4], [-2.4, -6.6]),
  road([STUDIO.x + 1.16, STUDIO.z + 0.8], [STUDIO.x + 1, STUDIO.z + 1.6], [6.6, 3.7], [4.9, 1.6], [4.9, -2.4], [4.3, -5.6], [3.4, -6.6]),
] as const; // prettier-ignore

export const STREETS = [
  road([-2.4, -6.6], [-6, -7.6], [-11, -6.8], [-16.5, -7.4]),
  road([-2.4, -6.6], [-4.6, -11], [-9.5, -13.4], [-16, -13.8]),
  road([-4.6, -11], [-5, -16], [-7.6, -19.4]),
  road([3.4, -6.6], [7, -7.8], [12, -6.8], [17, -7.8]),
  road([3.4, -6.6], [5, -12], [9.6, -14.4], [16, -14.6]),
  road([5, -12], [4.6, -17], [8.6, -21.6], [15, -23]),
] as const; // prettier-ignore

/** The land, its beaches, and its paths. */
export const buildLand = ({ put }: Heap) => {
  put(cloth(land, [-72, -104, 72, 24], 0.5), '#8fa263');
  put(cloth(beach, [-12, -40, 14, 24], 0.25), '#d8c194');
  const lay = (path: (typeof PATHS)[number], wide: number) => {
    const over = path.points.map(
      ({ x, z }) => new THREE.Vector3(x, land(x, z), z),
    );
    put(band(over, wide, { thick: 0.3, lift: 0.045, edge: 0.03 }), '#dfcaa0');
  };
  for (const path of PATHS) lay(path, 0.16);
  for (const path of STREETS) lay(path, 0.36);
};
