import * as THREE from 'three';

interface EdgePoint {
  readonly x: number;
  readonly z: number;
  readonly nx: number;
  readonly nz: number;
}

interface CutPoint {
  readonly out: number;
  readonly y: number;
  readonly no: number;
  readonly ny: number;
}

const QUARTER = Math.PI / 2;
const ROUND = 24;
const BEVEL = 8;

const outline = (
  w: number,
  d: number,
  corner: number,
  round: number,
): readonly EdgePoint[] =>
  (
    [
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1],
    ] as const
  ).flatMap(([sx, sz], turn) =>
    Array.from({ length: round + 1 }, (_, i) => {
      const angle = (turn + i / round) * QUARTER;
      const [nx, nz] = [Math.cos(angle), Math.sin(angle)];
      return {
        x: sx * (w / 2 - corner) + nx * corner,
        z: sz * (d / 2 - corner) + nz * corner,
        nx,
        nz,
      };
    }),
  );

const bevel = (
  size: number,
  y: number,
  up: 1 | -1,
  steps: number,
): readonly CutPoint[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const angle = ((up > 0 ? i : steps - i) / steps) * QUARTER;
    const [no, ny] = [Math.cos(angle), up * Math.sin(angle)];
    return { out: size * (no - 1), y: y + size * (ny - up), no, ny };
  });

export const slab = (
  [w, h, d]: readonly [number, number, number],
  {
    corner = Math.min(w, d) * 0.16,
    edge = Math.min(Math.min(w, h, d) * 0.12, 0.1),
    fine = 1,
  }: {
    readonly corner?: number;
    readonly edge?: number;
    readonly fine?: number;
  } = {},
): THREE.BufferGeometry => {
  const round = Math.max(edge, Math.min(corner, w / 2, d / 2));
  const foot = edge * 0.4;
  const around = outline(w, d, round, Math.ceil(ROUND * fine));
  const steps = Math.ceil(BEVEL * fine);
  const cut = [...bevel(foot, 0, -1, steps), ...bevel(edge, h, 1, steps)];
  const at: number[] = [];
  const look: number[] = [];
  const faces: number[] = [];
  const point = (
    x: number,
    y: number,
    z: number,
    normal: readonly number[],
  ) => {
    at.push(x, y, z);
    look.push(...normal);
    return at.length / 3 - 1;
  };
  const rings = around.map(({ x, z, nx, nz }) =>
    cut.map(({ out, y, no, ny }) =>
      point(x + nx * out, y, z + nz * out, [nx * no, ny, nz * no]),
    ),
  );
  rings.forEach((ring, i) => {
    const next = rings[(i + 1) % rings.length] ?? ring;
    for (let j = 0; j + 1 < cut.length; j += 1) {
      const [a, b, c, e] = [ring[j]!, ring[j + 1]!, next[j]!, next[j + 1]!];
      faces.push(a, b, c, c, b, e);
    }
  });
  for (const [y, inset, up] of [
    [0, foot, -1],
    [h, edge, 1],
  ] as const) {
    const middle = point(0, y, 0, [0, up, 0]);
    const rim = around.map(({ x, z, nx, nz }) =>
      point(x - nx * inset, y, z - nz * inset, [0, up, 0]),
    );
    rim.forEach((a, i) => {
      const b = rim[(i + 1) % rim.length]!;
      faces.push(middle, ...(up > 0 ? [b, a] : [a, b]));
    });
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  shape.setAttribute('normal', new THREE.Float32BufferAttribute(look, 3));
  shape.setAttribute(
    'uv',
    new THREE.Float32BufferAttribute(new Float32Array((at.length / 3) * 2), 2),
  );
  shape.setIndex(faces);
  return shape;
};
