export type V3 = [number, number, number];

export const Kind = {
  still: 0,
  flow: 2,
  orbit: 4,
  twinkle: 5,
  cycle: 6,
  reveal: 8,
  message: 11,
  arrive: 12,
  travel: 13,
  glide: 14,
  gather: 15,
  pop: 16,
  ripple: 17,
  stream: 18,
} as const;

export const STORY = 9;

export type Motion = readonly [
  kind: number,
  phase: number,
  a: number,
  b: number,
  c: number,
];

export const STILL: Motion = [Kind.still, 0, 0, 0, 0];

export type Cloud = {
  readonly n: number;
  readonly random: () => number;
  readonly left: () => number;
  readonly add: (p: V3, bright?: number, motion?: Motion) => void;
};

export type Baked = {
  readonly pos: Float32Array;
  readonly aux: Float32Array;
};

export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function cloud(
  n: number,
  seed: number,
  room = n,
): { readonly cloud: Cloud; readonly take: () => Baked & { count: number } } {
  const pos = new Float32Array(room * 4);
  const aux = new Float32Array(room * 4);
  const random = seeded(seed);
  let i = 0;
  const add = (p: V3, bright = 1, motion: Motion = STILL) => {
    if (i >= room) return;
    const o = i * 4;
    pos[o] = p[0];
    pos[o + 1] = p[1];
    pos[o + 2] = p[2];
    pos[o + 3] = bright;
    const phase = motion[1] - Math.floor(motion[1]);
    aux[o] = motion[0] + Math.min(phase, 0.999);
    aux[o + 1] = motion[2];
    aux[o + 2] = motion[3];
    aux[o + 3] = motion[4];
    i++;
  };
  return {
    cloud: { n, random, left: () => room - i, add },
    take: () => ({ pos, aux, count: i }),
  };
}

export function moved(c: Cloud, place: (p: V3) => V3): Cloud {
  return { ...c, add: (p, bright, motion) => c.add(place(p), bright, motion) };
}
