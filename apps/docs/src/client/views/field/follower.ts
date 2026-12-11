import type { Spot } from './placement.ts';
import { blendOf } from './scroll.ts';

export type Comet = {
  readonly head: [number, number, number, number];
  readonly ribbon: Float32Array;
  ribbonCount: number;
  readonly step: (input: {
    readonly t: number;
    readonly time: number;
    readonly dt: number;
    readonly spots: readonly Spot[];
    readonly aspect: number;
    readonly on: boolean;
  }) => void;
};

const RIBBON_SAMPLES = 160;
const PLACES_KEPT = 2048;
const PLACE_SPACING = 0.004;
const WHOLE_FOR_SECONDS = 0.6;
const GONE_AFTER_SECONDS = 2.4;

const catmull = (a: number, b: number, c: number, d: number, u: number) =>
  0.5 *
  (2 * b +
    (-a + c) * u +
    (2 * a - 5 * b + 4 * c - d) * u * u +
    (-a + 3 * b - 3 * c + d) * u * u * u);

function path(
  t: number,
  time: number,
  spots: readonly Spot[],
  aspect: number,
): [number, number, number] {
  const last = spots.length - 1;
  const k = Math.min(Math.floor(t), Math.max(last - 1, 0));
  const u = blendOf(Math.min(Math.max(t - k, 0), 1));
  const at = (i: number) => spots[Math.min(Math.max(i, 0), last)]!;
  const [p0, p1, p2, p3] = [at(k - 1), at(k), at(k + 1), at(k + 2)];
  const cx = catmull(p0.x, p1.x, p2.x, p3.x, u);
  const cy = catmull(p0.y, p1.y, p2.y, p3.y, u);
  const scale = p1.scale + (p2.scale - p1.scale) * u;

  const arc = Math.sin(Math.PI * u);
  const across = Math.min(Math.abs(p2.x - p1.x) / 0.3, 1);
  const swing = (k % 2 === 0 ? 1 : -1) * aspect * 0.3;

  const a = time * 0.5;
  const r = scale * 0.98 * (1 - 0.55 * arc * (1 - across));
  const ox = Math.cos(a) * r;
  const oy = Math.sin(a) * r * 0.3;
  const oz = Math.sin(a) * r * 0.8;
  const lean = -0.32;
  return [
    cx + ox * Math.cos(lean) - oy * Math.sin(lean) + arc * swing * (1 - across),
    cy + ox * Math.sin(lean) + oy * Math.cos(lean) + arc * 0.22 * across,
    oz + arc * (0.25 + 0.25 * across),
  ];
}

export function comet(): Comet {
  const kept = new Float64Array(PLACES_KEPT * 4);
  let written = 0;
  let clock = 0;
  const place = (i: number) =>
    ((written - 1 - i + PLACES_KEPT * 4) % PLACES_KEPT) * 4;

  const self: Comet = {
    head: [0, 0, 0, 0],
    ribbon: new Float32Array(RIBBON_SAMPLES * 2 * 8),
    ribbonCount: 0,
    step({ t, time, dt, spots, aspect, on }) {
      clock += dt;
      const strength =
        self.head[3] +
        ((on ? 1 : 0) - self.head[3]) * (1 - Math.exp(-dt * 2.5));
      self.head[3] = strength < 0.002 ? 0 : strength;
      if (self.head[3] === 0) {
        written = 0;
        self.ribbonCount = 0;
        return;
      }

      const [x, y, z] = path(t, time, spots, aspect);
      self.head[0] = x;
      self.head[1] = y;
      self.head[2] = z;
      const o = written > 0 ? place(0) : -1;
      if (
        o < 0 ||
        Math.hypot(x - kept[o]!, y - kept[o + 1]!, z - kept[o + 2]!) >
          PLACE_SPACING
      ) {
        const n = (written % PLACES_KEPT) * 4;
        kept[n] = x;
        kept[n + 1] = y;
        kept[n + 2] = z;
        kept[n + 3] = clock;
        written++;
      }
      ribbon(Math.max(aspect, 1) * 1.4);
    },
  };

  let line = new Float64Array(4096);
  let lineLength = 0;
  const samples = new Float64Array(RIBBON_SAMPLES * 4);
  const points = [
    new Float64Array(4),
    new Float64Array(4),
    new Float64Array(4),
    new Float64Array(4),
  ] as const;

  const push = (x: number, y: number, z: number, age: number) => {
    if (lineLength + 4 > line.length) {
      const grown = new Float64Array(line.length * 2);
      grown.set(line);
      line = grown;
    }
    line[lineLength] = x;
    line[lineLength + 1] = y;
    line[lineLength + 2] = z;
    line[lineLength + 3] = age;
    lineLength += 4;
  };

  const read = (i: number, held: number, into: Float64Array) => {
    if (i <= 0) {
      into[0] = self.head[0];
      into[1] = self.head[1];
      into[2] = self.head[2];
      into[3] = clock;
      return;
    }
    const o = place(Math.min(i - 1, held - 1));
    into[0] = kept[o]!;
    into[1] = kept[o + 1]!;
    into[2] = kept[o + 2]!;
    into[3] = kept[o + 3]!;
  };

  function smoothed(length: number): void {
    const held = Math.min(written, PLACES_KEPT);
    const [p0, p1, p2, p3] = points;
    lineLength = 0;
    push(self.head[0], self.head[1], self.head[2], 0);
    let walked = 0;
    for (let j = 0; j < held && walked < length; j++) {
      read(j - 1, held, p0);
      read(j, held, p1);
      read(j + 1, held, p2);
      read(j + 2, held, p3);
      if (clock - p2[3]! > GONE_AFTER_SECONDS + 0.2) break;
      const d = Math.hypot(p2[0]! - p1[0]!, p2[1]! - p1[1]!, p2[2]! - p1[2]!);
      const steps = Math.min(16, Math.max(1, Math.ceil(d / 0.01)));
      for (let k = 1; k <= steps; k++) {
        const u = k / steps;
        const x = catmull(p0[0]!, p1[0]!, p2[0]!, p3[0]!, u);
        const y = catmull(p0[1]!, p1[1]!, p2[1]!, p3[1]!, u);
        const z = catmull(p0[2]!, p1[2]!, p2[2]!, p3[2]!, u);
        const n = lineLength;
        walked += Math.hypot(
          x - line[n - 4]!,
          y - line[n - 3]!,
          z - line[n - 2]!,
        );
        push(x, y, z, clock - (p1[3]! + (p2[3]! - p1[3]!) * u));
      }
    }
  }

  function ribbon(length: number): void {
    smoothed(length);
    const step = length / (RIBBON_SAMPLES - 1);
    samples[0] = line[0]!;
    samples[1] = line[1]!;
    samples[2] = line[2]!;
    samples[3] = 0;
    let filled = 4;
    let walked = 0;
    let want = step;
    for (let i = 4; i < lineLength && filled < RIBBON_SAMPLES * 4; i += 4) {
      const px = line[i - 4]!;
      const py = line[i - 3]!;
      const pz = line[i - 2]!;
      const pt = line[i - 1]!;
      const qx = line[i]!;
      const qy = line[i + 1]!;
      const qz = line[i + 2]!;
      const qt = line[i + 3]!;
      const d = Math.hypot(qx - px, qy - py, qz - pz);
      while (d > 0 && walked + d >= want && filled < RIBBON_SAMPLES * 4) {
        const f = (want - walked) / d;
        const seconds = pt + (qt - pt) * f;
        const byTime = Math.min(
          Math.max(
            (seconds - WHOLE_FOR_SECONDS) /
              (GONE_AFTER_SECONDS - WHOLE_FOR_SECONDS),
            0,
          ),
          1,
        );
        const age = Math.max(want / length, byTime);
        samples[filled] = px + (qx - px) * f;
        samples[filled + 1] = py + (qy - py) * f;
        samples[filled + 2] = pz + (qz - pz) * f;
        samples[filled + 3] = age;
        filled += 4;
        want += step;
        if (age >= 1) break;
      }
      walked += d;
      if (samples[filled - 1]! >= 1) break;
    }
    const count = filled / 4;
    if (count < 2) {
      self.ribbonCount = 0;
      return;
    }
    const out = self.ribbon;
    for (let s = 0; s < count; s++) {
      const back = s === count - 1;
      const nb = back ? s - 1 : s + 1;
      for (let side = -1; side <= 1; side += 2) {
        const o = (s * 2 + (side + 1) / 2) * 8;
        out[o] = samples[s * 4]!;
        out[o + 1] = samples[s * 4 + 1]!;
        out[o + 2] = samples[s * 4 + 2]!;
        out[o + 3] = samples[s * 4 + 3]!;
        out[o + 4] = samples[nb * 4]!;
        out[o + 5] = samples[nb * 4 + 1]!;
        out[o + 6] = samples[nb * 4 + 2]!;
        out[o + 7] = back ? -side : side;
      }
    }
    self.ribbonCount = count * 2;
  }

  return self;
}
