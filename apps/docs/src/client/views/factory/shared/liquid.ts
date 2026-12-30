import * as THREE from 'three';
import { Font, type FontData } from 'three/addons/loaders/FontLoader.js';
import googleSans from './google-sans.json';
import { clamp } from './time.ts';

const FIRM = 14;
const FINE = 0.018;
const LONG = 74;
const TALL = 64;
const LEFT = (-(LONG - 1) / 2) * FINE;
const LOW = -0.28;

const PUFF = 0.06;
const BOLD = 0.01;
const SMOOTH = 3;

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

const fields = new Map<string, Float32Array>();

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
  let away = new Float32Array(LONG * TALL);
  for (let i = 0; i < away.length; i += 1) {
    const x = LEFT + (i % LONG) * FINE + middle;
    const y = LOW + Math.floor(i / LONG) * FINE;
    let near = 9;
    let isIn = false;
    for (const line of lines) {
      let [ax, ay] = line.at(-1) ?? [0, 0];
      for (const [bx, by] of line) {
        const [ex, ey] = [bx - ax, by - ay];
        const long = ex * ex + ey * ey;
        const u = long ? clamp(((x - ax) * ex + (y - ay) * ey) / long) : 0;
        near = Math.min(near, Math.hypot(x - ax - ex * u, y - ay - ey * u));
        if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax)
          isIn = !isIn;
        [ax, ay] = [bx, by];
      }
    }
    away[i] = isIn ? -near : near;
  }
  for (let i = 0; i < SMOOTH; i += 1) away = smoothed(away);
  const field = away.map((one) => Math.exp(FIRM * (BOLD - one)));
  fields.set(letter, field);
  return field;
};

export interface Drop {
  readonly from: string;
  readonly to: string;
  readonly u: number;
  readonly em: number;
  readonly x: number;
  readonly y: number;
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
  let low = 0;
  let half = 0.35;
  let edge = 0.08;
  let bulge = 0.2;
  let soft = 0.2;

  const pour = ({ from, to, u, em, x, y }: Drop) => {
    const [a, b] = [fieldOf(from), fieldOf(to)];
    const grow = step / em / FINE;
    const firstX = ((start - x) / em - LEFT) / FINE;
    const firstY = ((low - y) / em - LOW) / FINE;
    const [left, bottom] = [
      Math.max(0, Math.ceil(-firstX / grow)),
      Math.max(0, Math.ceil(-firstY / grow)),
    ];
    const right = Math.min(columns, Math.ceil((LONG - 1 - firstX) / grow));
    const top = Math.min(rows, Math.ceil((TALL - 1 - firstY) / grow));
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
          (1 - u) *
            (a[k]! * p +
              a[k + 1]! * q +
              a[k + LONG]! * r +
              a[k + LONG + 1]! * s) +
          u *
            (b[k]! * p +
              b[k + 1]! * q +
              b[k + LONG]! * r +
              b[k + LONG + 1]! * s);
        const i = row * columns + column;
        if (one > mass[i]!) mass[i] = one;
      }
    }
  };

  const corner = (
    column: number,
    row: number,
    sx: number,
    sy: number,
    depth: number,
  ) => {
    const lean = 1 - clamp(depth / edge);
    const face = Math.sqrt(1 - lean * lean);
    const long = Math.hypot(sx, sy) || 1;
    const z = half - bulge * (1 - face);
    for (let side = 1; side >= -1; side -= 2) {
      const k = corners * 3;
      at[k] = start + column * step;
      at[k + 1] = low + row * step;
      at[k + 2] = z * side;
      way[k] = (sx / long) * lean;
      way[k + 1] = (sy / long) * lean;
      way[k + 2] = (face + 0.0001) * side;
      corners += 1;
    }
    return corners - 2;
  };
  const point = (i: number) => {
    if (inside[i]! < 0)
      inside[i] = corner(
        i % columns,
        Math.floor(i / columns),
        mass[i - 1]! - mass[i + 1]!,
        mass[i - columns]! - mass[i + columns]!,
        Math.log(mass[i]!) * soft,
      );
    return inside[i]!;
  };
  const crossing = (i: number, isUp: boolean) => {
    const kept = isUp ? upward : across;
    if (kept[i]! < 0) {
      const j = i + (isUp ? columns : 1);
      const first = Math.log(Math.max(1e-6, mass[i]!));
      const v = first / (first - Math.log(Math.max(1e-6, mass[j]!)));
      const w = 1 - v;
      kept[i] = corner(
        (i % columns) + (isUp ? 0 : v),
        Math.floor(i / columns) + (isUp ? v : 0),
        (mass[i - 1]! - mass[i + 1]!) * w + (mass[j - 1]! - mass[j + 1]!) * v,
        (mass[i - columns]! - mass[i + columns]!) * w +
          (mass[j - columns]! - mass[j + columns]!) * v,
        0,
      );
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
      const isHeld = mass[one]! > 1;
      if (isHeld) {
        ring[sides] = point(one);
        rim[sides] = 0;
        sides += 1;
      }
      if (isHeld !== mass[two]! > 1) {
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
      face(one, one + 1, next);
      face(next, one + 1, next + 1);
    }
  };

  const flow = (drops: readonly Drop[], deep: number) => {
    mass.fill(0);
    inside.fill(-1);
    across.fill(-1);
    upward.fill(-1);
    [corners, count] = [0, 0];
    const em = Math.max(...drops.map((drop) => drop.em));
    low = Math.min(...drops.map(({ y }) => y)) - em * 0.3;
    half = deep / 2;
    edge = em * PUFF;
    bulge = Math.min(half * 0.8, edge * 1.3);
    soft = em / FIRM;
    for (const drop of drops) pour(drop);
    for (let row = 1; row < rows - 2; row += 1)
      for (let i = row * columns + 1; i < (row + 1) * columns - 2; i += 1)
        if (
          (mass[i]! > 1 ||
            mass[i + 1]! > 1 ||
            mass[i + columns]! > 1 ||
            mass[i + columns + 1]! > 1) &&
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
  const step = em * 0.032;
  const { shape, flow } = liquid({
    step,
    columns: Math.ceil((total + 0.4) / 0.032),
    rows: Math.ceil(1.35 / 0.032),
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
  );
  return shape;
};
