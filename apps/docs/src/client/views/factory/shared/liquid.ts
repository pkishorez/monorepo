import * as THREE from 'three';
import { Font, type FontData } from 'three/addons/loaders/FontLoader.js';
import googleSans from './google-sans.json';

const FINE = 0.018;
const LONG = 74;
const TALL = 64;
const LEFT = (-(LONG - 1) / 2) * FINE;
const LOW = -0.28;

const BOLD = 0.01;
const SMOOTH = 3;
const FAR = 0.3;
const EMPTY = -9;
const CELL = 0.045;

const smoothed = (from: Float32Array) => {
  const to = from.slice();
  for (let row = 1; row < TALL - 1; row += 1)
    for (let i = row * LONG + 1; i < (row + 1) * LONG - 1; i += 1)
      to[i] =
        (from[i]! * 4 +
          from[i - 1]! +
          from[i + 1]! +
          from[i - LONG]! +
          from[i + LONG]!) /
        8;
  return to;
};

const font = new Font(googleSans as unknown as FontData);
const glyphs: Readonly<Record<string, { readonly ha: number }>> =
  googleSans.glyphs;

export const CAPITAL = 0.7;
export const widthOf = (letter: string) =>
  ((glyphs[letter]?.ha ?? 0) / googleSans.resolution) * 1.03;

export const DISC = '•';

const discField = () =>
  Float32Array.from(
    { length: LONG * TALL },
    (_, i) =>
      CAPITAL / 2 -
      Math.hypot(
        LEFT + (i % LONG) * FINE,
        LOW + Math.floor(i / LONG) * FINE - CAPITAL / 2,
      ),
  );

const fields = new Map<string, Float32Array>([[DISC, discField()]]);

const fieldOf = (letter: string) => {
  const known = fields.get(letter);
  if (known) return known;
  const lines = font
    .generateShapes(letter, 1)
    .flatMap((shape) => {
      const { shape: outline, holes } = shape.extractPoints(8);
      return [outline, ...holes];
    })
    .map((line) => line.map(({ x, y }) => [x, y] as const));
  const middle = widthOf(letter) / 2;
  let away = new Float32Array(LONG * TALL).fill(FAR * FAR);
  const isIn = new Uint8Array(LONG * TALL);
  const columnAt = (x: number) => (x - middle - LEFT) / FINE;
  const rowAt = (y: number) => (y - LOW) / FINE;
  for (const line of lines) {
    let [ax, ay] = line.at(-1) ?? [0, 0];
    for (const [bx, by] of line) {
      const [ex, ey] = [bx - ax, by - ay];
      const long = ex * ex + ey * ey || 1;
      const [low, high] = [
        Math.max(0, Math.ceil(rowAt(Math.min(ay, by) - FAR))),
        Math.min(TALL - 1, Math.floor(rowAt(Math.max(ay, by) + FAR))),
      ];
      const [left, right] = [
        Math.max(0, Math.ceil(columnAt(Math.min(ax, bx) - FAR))),
        Math.min(LONG - 1, Math.floor(columnAt(Math.max(ax, bx) + FAR))),
      ];
      for (let row = low; row <= high; row += 1) {
        const dy = LOW + row * FINE - ay;
        for (let column = left; column <= right; column += 1) {
          const dx = LEFT + column * FINE + middle - ax;
          const u = Math.min(1, Math.max(0, (dx * ex + dy * ey) / long));
          const [nx, ny] = [dx - ex * u, dy - ey * u];
          const near = nx * nx + ny * ny;
          const i = row * LONG + column;
          if (near < away[i]!) away[i] = near;
        }
        if (ay > dy + ay !== by > dy + ay) {
          const end = columnAt((ex * dy) / ey + ax);
          for (let column = 0; column < Math.min(LONG, end); column += 1)
            isIn[row * LONG + column]! ^= 1;
        }
      }
      [ax, ay] = [bx, by];
    }
  }
  away = away.map((near, i) => Math.sqrt(near) * (isIn[i] ? -1 : 1));
  for (let i = 0; i < SMOOTH; i += 1) away = smoothed(away);
  const field = away.map((one) => BOLD - one);
  fields.set(letter, field);
  return field;
};

export const learn = (words: readonly string[]) => {
  for (const letter of new Set(words.join('').replaceAll(' ', '')))
    fieldOf(letter);
};

export interface Drop {
  readonly from: string;
  readonly to: string;
  readonly u: number;
  readonly melt?: number;
  readonly em: number;
  readonly x: number;
  readonly y: number;
}

export interface Softness {
  readonly soft?: number;
  readonly sticky?: number;
}

export const liquid = ({
  step,
  columns,
  rows,
}: {
  readonly step: number;
  readonly columns: number;
  readonly rows: number;
}) => {
  const points = columns * rows;
  const start = (-(columns - 1) / 2) * step;
  const most = Math.min(60_000, points * 3);
  const shape = new THREE.BufferGeometry();
  const at = new Float32Array(most * 3);
  const way = new Float32Array(most * 3);
  const faces = new Uint16Array(most * 6);
  const places = new THREE.BufferAttribute(at, 3);
  const ways = new THREE.BufferAttribute(way, 3);
  const order = new THREE.BufferAttribute(faces, 1);
  for (const one of [places, ways, order]) one.setUsage(THREE.DynamicDrawUsage);
  shape.setAttribute('position', places);
  shape.setAttribute('normal', ways);
  shape.setIndex(order);

  const mass = new Float32Array(points);
  const inside = new Int32Array(points);
  const across = new Int32Array(points);
  const upward = new Int32Array(points);
  const ring = new Int32Array(8);
  const rim = new Uint8Array(8);
  let corners = 0;
  let count = 0;
  let [leftmost, rightmost, lowest, highest] = [0, columns, 0, rows];
  let low = 0;
  let half = 0.35;
  let round = 0.1;
  let goo = 0;

  const pour = ({ from, to, u, melt = 0, em, x, y }: Drop) => {
    const [a, b, c] = [fieldOf(from), fieldOf(to), fieldOf(DISC)];
    const [first, last] = [(1 - u) * (1 - melt), u * (1 - melt)];
    const grow = step / em / FINE;
    const firstX = ((start - x) / em - LEFT) / FINE;
    const firstY = ((low - y) / em - LOW) / FINE;
    const [left, bottom] = [
      Math.max(0, Math.ceil(-firstX / grow)),
      Math.max(0, Math.ceil(-firstY / grow)),
    ];
    const right = Math.min(columns, Math.ceil((LONG - 1 - firstX) / grow));
    const top = Math.min(rows, Math.ceil((TALL - 1 - firstY) / grow));
    leftmost = Math.min(leftmost, left);
    rightmost = Math.max(rightmost, right);
    lowest = Math.min(lowest, bottom);
    highest = Math.max(highest, top);
    for (let row = bottom; row < top; row += 1) {
      const fy = firstY + row * grow;
      const iy = Math.floor(fy);
      const v = fy - iy;
      for (let column = left; column < right; column += 1) {
        const fx = firstX + column * grow;
        const ix = Math.floor(fx);
        const h = fx - ix;
        const k = iy * LONG + ix;
        const p = (1 - h) * (1 - v);
        const q = h * (1 - v);
        const r = (1 - h) * v;
        const s = h * v;
        const one =
          em *
          (first *
            (a[k]! * p +
              a[k + 1]! * q +
              a[k + LONG]! * r +
              a[k + LONG + 1]! * s) +
            last *
              (b[k]! * p +
                b[k + 1]! * q +
                b[k + LONG]! * r +
                b[k + LONG + 1]! * s) +
            melt *
              (c[k]! * p +
                c[k + 1]! * q +
                c[k + LONG]! * r +
                c[k + LONG + 1]! * s));
        const i = row * columns + column;
        const other = mass[i]!;
        const close = Math.max(0, goo - Math.abs(one - other));
        mass[i] =
          Math.max(one, other) + (goo ? (close * close) / (4 * goo) : 0);
      }
    }
  };

  const corner = (
    column: number,
    row: number,
    z: number,
    wayX: number,
    wayY: number,
    wayZ: number,
  ) => {
    const k = corners * 3;
    at[k] = start + column * step;
    at[k + 1] = low + row * step;
    at[k + 2] = z;
    way[k] = wayX;
    way[k + 1] = wayY;
    way[k + 2] = wayZ;
    corners += 1;
  };
  const cut = (
    column: number,
    row: number,
    deep: number,
    wayX: number,
    wayY: number,
  ) => {
    const long = Math.hypot(wayX, wayY) || 1;
    const out = Math.max(0, 1 - deep / round);
    const up = Math.sqrt(1 - out * out);
    const z = half - round * (1 - up);
    const [x, y] = [(wayX / long) * out, (wayY / long) * out];
    corner(column, row, z, x, y, up);
    corner(column, row, -z, x, y, -up);
    return corners - 2;
  };
  const point = (i: number) => {
    if (inside[i]! < 0)
      inside[i] = cut(
        i % columns,
        Math.floor(i / columns),
        mass[i]!,
        mass[i - 1]! - mass[i + 1]!,
        mass[i - columns]! - mass[i + columns]!,
      );
    return inside[i]!;
  };
  const crossing = (i: number, isUp: boolean) => {
    const kept = isUp ? upward : across;
    if (kept[i]! < 0) {
      const j = i + (isUp ? columns : 1);
      const v = mass[i]! / (mass[i]! - mass[j]!);
      const w = 1 - v;
      const column = (i % columns) + (isUp ? 0 : v);
      const row = Math.floor(i / columns) + (isUp ? v : 0);
      const sx =
        (mass[i - 1]! - mass[i + 1]!) * w + (mass[j - 1]! - mass[j + 1]!) * v;
      const sy =
        (mass[i - columns]! - mass[i + columns]!) * w +
        (mass[j - columns]! - mass[j + columns]!) * v;
      const long = Math.hypot(sx, sy) || 1;
      kept[i] = cut(column, row, 0, sx, sy);
      corner(column, row, half - round, sx / long, sy / long, 0);
      corner(column, row, round - half, sx / long, sy / long, 0);
    }
    return kept[i]!;
  };
  const face = (one: number, two: number, three: number) => {
    faces[count] = one;
    faces[count + 1] = two;
    faces[count + 2] = three;
    count += 3;
  };
  const cell = (i: number) => {
    let sides = 0;
    for (let k = 0; k < 4; k += 1) {
      const one =
        k === 0 ? i : k === 1 ? i + 1 : k === 2 ? i + columns + 1 : i + columns;
      const two =
        k === 0 ? i + 1 : k === 1 ? i + columns + 1 : k === 2 ? i + columns : i;
      const isHeld = mass[one]! > 0;
      if (isHeld) {
        ring[sides] = point(one);
        rim[sides] = 0;
        sides += 1;
      }
      if (isHeld !== mass[two]! > 0) {
        ring[sides] = crossing(
          k === 1 ? i + 1 : k === 2 ? i + columns : i,
          k % 2 === 1,
        );
        rim[sides] = isHeld ? 1 : 0;
        sides += 1;
      }
    }
    for (let k = 1; k < sides - 1; k += 1) {
      face(ring[0]!, ring[k]!, ring[k + 1]!);
      face(ring[0]! + 1, ring[k + 1]! + 1, ring[k]! + 1);
    }
    for (let k = 0; k < sides; k += 1) {
      if (!rim[k]) continue;
      const one = ring[k]!;
      const next = ring[(k + 1) % sides]!;
      face(one + 2, one + 3, next + 2);
      face(next + 2, one + 3, next + 3);
    }
  };

  const flow = (
    drops: readonly Drop[],
    deep: number,
    { soft = 0.1, sticky = 0 }: Softness = {},
  ) => {
    const [first, last] = [
      Math.max(0, lowest - 2) * columns,
      Math.min(rows, highest + 2) * columns,
    ];
    mass.fill(EMPTY, first, last);
    for (const one of [inside, across, upward]) one.fill(-1, first, last);
    [corners, count] = [0, 0];
    [leftmost, rightmost, lowest, highest] = [columns, 0, rows, 0];
    const em = Math.max(...drops.map((drop) => drop.em));
    low = Math.min(...drops.map(({ y }) => y)) - em * 0.3;
    half = deep / 2;
    round = Math.min(soft, half);
    goo = sticky;
    for (const drop of drops) pour(drop);
    const [near, far] = [
      Math.max(1, leftmost - 1),
      Math.min(columns - 2, rightmost + 1),
    ];
    for (
      let row = Math.max(1, lowest - 1);
      row < Math.min(rows - 2, highest + 1);
      row += 1
    )
      for (let i = row * columns + near; i < row * columns + far; i += 1)
        if (
          (mass[i]! > 0 ||
            mass[i + 1]! > 0 ||
            mass[i + columns]! > 0 ||
            mass[i + columns + 1]! > 0) &&
          corners < most - 16
        )
          cell(i);
    for (const one of [places, ways, order]) {
      one.clearUpdateRanges();
      one.needsUpdate = true;
    }
    places.addUpdateRange(0, corners * 3);
    ways.addUpdateRange(0, corners * 3);
    order.addUpdateRange(0, count);
    shape.setDrawRange(0, count);
  };
  return { shape, flow };
};

export const lettering = (text: string, tall: number, deep: number) => {
  const em = tall / CAPITAL;
  const total = [...text].reduce((sum, one) => sum + widthOf(one), 0);
  const step = em * CELL;
  const { shape, flow } = liquid({
    step,
    columns: Math.ceil((total + 0.4) / CELL),
    rows: Math.ceil(1.35 / CELL),
  });
  let left = -total / 2;
  flow(
    [...text].flatMap((letter): Drop[] => {
      const wide = widthOf(letter);
      left += wide;
      return letter === ' '
        ? []
        : [
            {
              from: letter,
              to: letter,
              u: 0,
              em,
              x: (left - wide / 2) * em,
              y: 0,
            },
          ];
    }),
    deep,
    { soft: em * 0.035 },
  );
  return shape;
};
