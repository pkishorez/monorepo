import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { smooth } from '../kit.ts';
import { type Made, shapeOf } from '../made.ts';

export type Spot = readonly [number, number, number];

const bricks = new Map<string, THREE.BufferGeometry>();

/** A town has the same window hundreds of times: round its edges only once. */
const rounded = (w: number, h: number, d: number, round: number) => {
  const size = [w, h, d, round].join();
  const known = bricks.get(size) ?? new RoundedBoxGeometry(w, h, d, 2, round);
  bricks.set(size, known);
  return new THREE.BufferGeometry().copy(known);
};

/** A small box standing on the floor, with edges that catch the light. */
export const brick = (
  [w, h, d]: Spot,
  [x, y, z]: Spot = [0, 0, 0],
  round = 0.03,
): THREE.BufferGeometry =>
  rounded(w, h, d, Math.min(round, Math.min(w, h, d) * 0.45)).translate(
    x,
    y + h / 2,
    z,
  );

/** A round post, wider or narrower at its top. */
export const post = (
  low: number,
  high: number,
  tall: number,
  [x, y, z]: Spot = [0, 0, 0],
  sides = 16,
) =>
  new THREE.CylinderGeometry(high, low, tall, sides).translate(
    x,
    y + tall / 2,
    z,
  );

/** A soft lump: a crown of leaves, a cushion, a stone. */
export const lump = (r: number, [x, y, z]: Spot, flat = 1, fine = 12) =>
  new THREE.SphereGeometry(r, fine, Math.ceil(fine * 0.75))
    .scale(1, flat, 1)
    .translate(x, y, z);

/** A flat shape with a depth, its back at z = 0. */
export const cut = (shape: THREE.Shape, deep: number, round = 0.02) =>
  new THREE.ExtrudeGeometry(shape, {
    depth: deep - round * 2,
    bevelSize: round,
    bevelThickness: round,
    bevelOffset: -round,
    bevelSegments: 2,
    curveSegments: 16,
  }).translate(0, 0, round);

/** A corner-to-corner rectangle, to cut a wall or a hole from. */
export const rect = <Shape extends THREE.Path>(
  into: Shape,
  [x1, y1, x2, y2]: readonly [number, number, number, number],
) => {
  into.moveTo(x1, y1);
  into.lineTo(x2, y1);
  into.lineTo(x2, y2);
  into.lineTo(x1, y2);
  into.closePath();
  return into;
};

/** The two slopes of a roof, its ridge along x. The eaves are at `y`. */
export const roof = (
  [wide, high, deep]: Spot,
  thick: number,
  y = 0,
): readonly THREE.BufferGeometry[] => {
  const lean = Math.atan2(high, deep / 2);
  const long = Math.hypot(high, deep / 2);
  return [1, -1].map((side) =>
    new RoundedBoxGeometry(wide, thick, long + thick * 0.6, 2, thick * 0.4)
      .rotateX(side * lean)
      .translate(0, y + high / 2, (side * deep) / 4),
  );
};

/** The triangle of wall under a roof whose ridge goes along x. */
export const gable = (deep: number, high: number, wide: number) => {
  const side = new THREE.Shape();
  side.moveTo(-deep / 2, 0);
  side.lineTo(deep / 2, 0);
  side.lineTo(0, high);
  side.closePath();
  return new THREE.ExtrudeGeometry(side, { depth: wide, bevelEnabled: false })
    .translate(0, 0, -wide / 2)
    .rotateY(Math.PI / 2);
};

export interface Way {
  readonly points: readonly THREE.Vector3[];
  readonly long: number;
  /** The place after so many units, and which way it goes there. */
  readonly at: (s: number) => { x: number; y: number; z: number; turn: number };
  /** The nearest place on the way: how far off, and after how many units. */
  readonly near: (
    x: number,
    z: number,
  ) => { off: number; s: number; y: number };
}

/** A smooth way through places on the map. */
export const way = (places: readonly Spot[], step = 0.4): Way => {
  const curve = new THREE.CatmullRomCurve3(
    places.map((place) => new THREE.Vector3(...place)),
    false,
    'centripetal',
  );
  curve.arcLengthDivisions = 1200;
  const long = curve.getLength();
  const count = Math.ceil(long / step);
  const points = curve.getSpacedPoints(count);
  const unit = long / count;
  return {
    points,
    long,
    at: (s) => {
      const i = Math.min(count - 1, Math.max(0, Math.floor(s / unit)));
      const [a, b] = [points[i]!, points[i + 1]!];
      const u = s / unit - i;
      const heading = (j: number) => {
        const [from, to] = [
          points[Math.max(0, j - 1)]!,
          points[Math.min(count, j + 1)]!,
        ];
        return Math.atan2(from.z - to.z, to.x - from.x);
      };
      const [one, two] = [heading(i), heading(i + 1)];
      const turned = Math.atan2(Math.sin(two - one), Math.cos(two - one));
      return {
        x: a.x + (b.x - a.x) * u,
        y: a.y + (b.y - a.y) * u,
        z: a.z + (b.z - a.z) * u,
        turn: one + turned * u,
      };
    },
    near: (x, z) => {
      let best = Infinity;
      let at = 0;
      points.forEach((point, i) => {
        const off = (point.x - x) ** 2 + (point.z - z) ** 2;
        if (off < best) [best, at] = [off, i];
      });
      // Between two points, the place on the line that joins them.
      const here = points[at]!;
      let found = { off: Math.sqrt(best), s: at * unit, y: here.y };
      for (const side of [-1, 1]) {
        const next = points[at + side];
        if (!next) continue;
        const [dx, dz] = [next.x - here.x, next.z - here.z];
        const u = ((x - here.x) * dx + (z - here.z) * dz) / (dx * dx + dz * dz);
        if (u <= 0) continue;
        const off = Math.hypot(x - here.x - dx * u, z - here.z - dz * u);
        if (off < found.off)
          found = {
            off,
            s: (at + side * u) * unit,
            y: here.y + (next.y - here.y) * u,
          };
      }
      return found;
    },
  };
};

/** Lays a band with cut edges along a way, such as a street or a rail. */
export const band = (
  points: readonly THREE.Vector3[],
  half: number,
  { thick = 0.2, edge = 0.03, aside = 0, lift = 0 } = {},
) => {
  const outline = [
    [-half, -thick], [-half, -edge], [-half + edge, 0],
    [half - edge, 0], [half, -edge], [half, -thick],
  ] as const; // prettier-ignore
  const at: number[] = [];
  const look: number[] = [];
  const frames = points.map((point, i) => {
    const [a, b] = [
      points[Math.max(0, i - 1)]!,
      points[Math.min(points.length - 1, i + 1)]!,
    ];
    const long = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { point, x: -(b.z - a.z) / long, z: (b.x - a.x) / long };
  });
  const corner = (i: number, j: number) => {
    const { point, x, z } = frames[i]!;
    const [out, up] = outline[j]!;
    return [
      point.x + x * (out + aside),
      point.y + up + lift,
      point.z + z * (out + aside),
    ];
  };
  for (let i = 0; i + 1 < frames.length; i += 1)
    for (let j = 0; j + 1 < outline.length; j += 1) {
      const [[o1, u1], [o2, u2]] = [outline[j]!, outline[j + 1]!];
      const long = Math.hypot(o2 - o1, u2 - u1);
      const [no, nu] = [-(u2 - u1) / long, (o2 - o1) / long];
      for (const [a, b] of [
        [i, j], [i + 1, j + 1], [i + 1, j],
        [i, j], [i, j + 1], [i + 1, j + 1],
      ] as const) {
        at.push(...corner(a, b));
        const { x, z } = frames[a]!;
        look.push(x * no, nu, z * no);
      }
    } // prettier-ignore
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  shape.setAttribute('normal', new THREE.Float32BufferAttribute(look, 3));
  shape.setAttribute(
    'uv',
    new THREE.Float32BufferAttribute(new Float32Array((at.length / 3) * 2), 2),
  );
  // Seen from both sides, whichever way the band runs.
  const face = new THREE.Vector3();
  const [p, q, r] = [
    new THREE.Vector3(),
    new THREE.Vector3(),
    new THREE.Vector3(),
  ];
  const position = shape.getAttribute('position');
  const normal = shape.getAttribute('normal');
  for (let i = 0; i < position.count; i += 3) {
    p.fromBufferAttribute(position, i);
    q.fromBufferAttribute(position, i + 1);
    r.fromBufferAttribute(position, i + 2);
    face.crossVectors(q.clone().sub(p), r.clone().sub(p));
    if (face.dot(new THREE.Vector3().fromBufferAttribute(normal, i)) >= 0)
      continue;
    position.setXYZ(i + 1, r.x, r.y, r.z);
    position.setXYZ(i + 2, q.x, q.y, q.z);
  }
  return shape;
};

/** Bends a straight thing along a way: its x becomes the length gone. */
export const bend = (shape: THREE.BufferGeometry, along: Way, from: number) => {
  const flat = shape.index ? shape.toNonIndexed() : shape;
  const position = flat.getAttribute('position');
  for (let i = 0; i < position.count; i += 1) {
    const { x, y, z, turn } = along.at(from + position.getX(i));
    const off = position.getZ(i);
    position.setXYZ(
      i,
      x + Math.sin(turn) * off,
      y + position.getY(i),
      z + Math.cos(turn) * off,
    );
  }
  flat.computeVertexNormals();
  return flat;
};

/** From 1 on the spot to 0 at the edge, round and soft like a hill. */
export const mound = (x: number, z: number, rx: number, rz: number) =>
  1 - smooth(Math.hypot(x / rx, z / rz));

/** The pieces of a model from Blender, ready to be joined with other shapes. */
export const pieces = (model: Made) =>
  model.map((piece) => {
    const shape = shapeOf(piece);
    const packed = shape.getAttribute('normal');
    const normals = new Float32Array(packed.count * 3);
    for (let i = 0; i < packed.count; i += 1)
      normals.set([packed.getX(i), packed.getY(i), packed.getZ(i)], i * 3);
    shape.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    shape.setAttribute(
      'uv',
      new THREE.BufferAttribute(new Float32Array(packed.count * 2), 2),
    );
    return { part: piece.part, colour: piece.colour as `#${string}`, shape };
  });
export type Pieces = ReturnType<typeof pieces>;
