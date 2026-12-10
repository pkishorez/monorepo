import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useReducedMotion } from 'motion/react';
import * as THREE from 'three';
import { useMode, useShot, useTheme } from './context.ts';
import { timing } from './motion.tsx';
import { pointerPoint, smoothDamp, usePointer } from './world.tsx';

// ─── Forms ───────────────────────────────────────────────────────────────────

/** A particle shape: one point per particle, and an optional tone (0–1) that picks its colour. */
export interface FormData {
  readonly positions: Float32Array;
  readonly tones?: Float32Array;
}

/** Builds a shape for `count` particles. May be async (text waits for its font). */
export type Form = (count: number) => FormData | Promise<FormData>;

/** A small seeded random, so a form looks the same on the Stage and in its Library still. */
export const seeded = (seed = 1) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
};

type Point = readonly [number, number, number, number?];

/** Any shape: a function from particle index (and a seeded random) to `[x, y, z, tone?]`. */
const points =
  (
    place: (index: number, count: number, random: () => number) => Point,
    seed = 1,
  ): Form =>
  (count) => {
    const random = seeded(seed);
    const positions = new Float32Array(count * 3);
    const tones = new Float32Array(count);
    for (let index = 0; index < count; index += 1) {
      const [x, y, z, tone] = place(index, count, random);
      positions[index * 3] = x;
      positions[index * 3 + 1] = y;
      positions[index * 3 + 2] = z;
      tones[index] = tone ?? random();
    }
    return { positions, tones };
  };

const gauss = (random: () => number) =>
  Math.sqrt(-2 * Math.log(Math.max(1e-6, random()))) *
  Math.cos(Math.PI * 2 * random());

const inBall = (random: () => number) => {
  const u = random() * 2 - 1;
  const theta = random() * Math.PI * 2;
  const ring = Math.sqrt(1 - u * u);
  return [Math.cos(theta) * ring, u, Math.sin(theta) * ring] as const;
};

const waitForFont = async (font: string) => {
  if (typeof document === 'undefined') return;
  // The player adds Google Fonts stylesheets as the deck mounts: wait for them to arrive first.
  const started = performance.now();
  while (performance.now() - started < 3000) {
    const pending = Array.from(
      document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'),
    ).some((link) => link.sheet === null);
    if (!pending) break;
    await new Promise((done) => setTimeout(done, 50));
  }
  try {
    await document.fonts.load(font);
    await document.fonts.ready;
  } catch {
    // A missing font falls back to the system one; the shape still reads.
  }
};

/** Ready-made particle forms. Each takes options and returns a `Form` for `ParticleMorph`'s `forms`. */
export const forms = {
  /** Any shape from a function of the particle index: `(index, count, random) => [x, y, z, tone?]`. */
  points,

  /** Another form, moved by `offset` and scaled by `scale`: to lift text off a floor, or set two forms apart. */
  moved:
    (form: Form, offset: readonly [number, number, number], scale = 1): Form =>
    async (count) => {
      const data = await form(count);
      const positions = new Float32Array(data.positions.length);
      for (let index = 0; index < positions.length; index += 1)
        positions[index] = data.positions[index]! * scale + offset[index % 3]!;
      return data.tones ? { positions, tones: data.tones } : { positions };
    },

  /** A loose cloud of dust, denser in the middle. */
  cloud: ({ radius = 8, squash = 1, seed = 1 } = {}): Form =>
    points((_, __, random) => {
      const [x, y, z] = inBall(random);
      // Soft-edged: most dust near the middle, a thin haze reaching past `radius`.
      const reach = Math.min(
        radius * 1.6,
        Math.abs(gauss(random)) * radius * 0.55,
      );
      return [x * reach, y * reach * squash, z * reach, reach / radius];
    }, seed),

  /** A sphere shell (`shell` > 0 thickens it). Tone runs pole to pole. */
  sphere: ({ radius = 2, shell = 0.04, seed = 2 } = {}): Form =>
    points((index, count, random) => {
      const golden = Math.PI * (3 - Math.sqrt(5));
      const y = 1 - (index / Math.max(1, count - 1)) * 2;
      const ring = Math.sqrt(1 - y * y);
      const theta = golden * index;
      const reach = radius * (1 + gauss(random) * shell);
      return [
        Math.cos(theta) * ring * reach,
        y * reach,
        Math.sin(theta) * ring * reach,
        (y + 1) / 2,
      ];
    }, seed),

  /** A spiral galaxy in the x–z plane. Tone runs core to rim. */
  galaxy: ({
    radius = 5,
    arms = 3,
    twist = 1.1,
    thickness = 0.18,
    seed = 3,
  } = {}): Form =>
    points((index, _, random) => {
      const reach = Math.pow(random(), 1.5) * radius;
      const angle = ((index % arms) / arms) * Math.PI * 2 + reach * twist;
      const scatter = (0.15 + reach * 0.08) * gauss(random) * 0.6;
      return [
        Math.cos(angle) * reach + scatter,
        gauss(random) * thickness * (1 - reach / radius) * 2,
        Math.sin(angle) * reach + gauss(random) * (0.15 + reach * 0.06),
        reach / radius,
      ];
    }, seed),

  /** A flat ring (a planet ring, a donut chart). Tone runs around it. */
  ring: ({
    radius = 3,
    width = 0.5,
    thickness = 0.05,
    sweep = 1,
    seed = 4,
  } = {}): Form =>
    points((_, __, random) => {
      const turn = random() * sweep;
      const angle = turn * Math.PI * 2;
      const reach = radius + (random() - 0.5) * width;
      return [
        Math.cos(angle) * reach,
        gauss(random) * thickness,
        Math.sin(angle) * reach,
        turn,
      ];
    }, seed),

  /** A double helix along y. Tone tells the two strands apart. */
  helix: ({
    radius = 1.2,
    height = 7,
    turns = 3,
    strands = 2,
    seed = 5,
  } = {}): Form =>
    points((index, _, random) => {
      const strand = index % strands;
      const along = random();
      const angle =
        along * turns * Math.PI * 2 + (strand / strands) * Math.PI * 2;
      const rung = random() < 0.18;
      const reach = rung ? radius * (random() * 2 - 1) : radius;
      return [
        Math.cos(angle) * reach + gauss(random) * 0.04,
        (along - 0.5) * height,
        Math.sin(angle) * reach + gauss(random) * 0.04,
        rung ? 0.5 : strand / Math.max(1, strands - 1),
      ];
    }, seed),

  /** A floor of dots in the x–z plane at height `y`, optionally rolling in waves. Tone runs from the centre out. */
  grid: ({
    width = 16,
    depth = 16,
    y = 0,
    wave = 0,
    lines = false,
    seed = 6,
  } = {}): Form =>
    points((index, count, random) => {
      const side = Math.ceil(Math.sqrt(count));
      let u = (index % side) / (side - 1);
      let v = Math.floor(index / side) / (side - 1);
      if (lines) {
        // Snap one axis to grid lines, so the dots draw a wireframe.
        const cells = 16;
        if (index % 2 === 0) u = Math.round(u * cells) / cells;
        else v = Math.round(v * cells) / cells;
      }
      const x = (u - 0.5) * width;
      const z = (v - 0.5) * depth;
      const height =
        wave *
        (Math.sin(x * 0.6) * Math.cos(z * 0.5) +
          0.5 * Math.sin(x * 1.3 + z * 0.9));
      return [
        x + (random() - 0.5) * 0.01,
        y + height,
        z,
        Math.min(1, Math.hypot(x / width, z / depth) * 1.6),
      ];
    }, seed),

  /** A box surface, or its whole volume. Tone runs bottom to top. */
  box: ({
    size = [3, 3, 3] as readonly [number, number, number],
    solid = false,
    seed = 7,
  } = {}): Form =>
    points((_, __, random) => {
      const [w, h, d] = size;
      const p = [random() - 0.5, random() - 0.5, random() - 0.5];
      if (!solid) {
        const face = Math.floor(random() * 3);
        p[face] = random() < 0.5 ? -0.5 : 0.5;
      }
      return [p[0]! * w, p[1]! * h, p[2]! * d, p[1]! + 0.5];
    }, seed),

  /**
   * Words drawn in particles, `width` world units wide, facing +z, `depth` thick. `font` is a CSS font
   * (the family must be in the deck's `fonts`). Lines split on `\n`. Tone runs left to right.
   */
  text:
    (
      text: string,
      {
        font = '700 200px Inter',
        width = 8,
        depth = 0.3,
        lineHeight = 1.05,
        seed = 8,
      }: {
        readonly font?: string;
        readonly width?: number;
        readonly depth?: number;
        readonly lineHeight?: number;
        readonly seed?: number;
      } = {},
    ): Form =>
    async (count) => {
      await waitForFont(font);
      const lines = text.split('\n');
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d', { willReadFrequently: true })!;
      context.font = font;
      const size = Number(/(\d+)px/.exec(font)?.[1] ?? 200);
      const wide = Math.max(
        ...lines.map((line) => context.measureText(line).width),
      );
      // Italic overhang reaches past the measured width: leave room either side.
      canvas.width = Math.ceil(wide + size * 0.8);
      canvas.height = Math.ceil(size * lineHeight * lines.length + size * 0.4);
      context.font = font;
      context.fillStyle = '#fff';
      context.textBaseline = 'middle';
      context.textAlign = 'center';
      lines.forEach((line, index) =>
        context.fillText(
          line,
          canvas.width / 2,
          size * 0.2 + size * lineHeight * (index + 0.5),
        ),
      );
      const pixels = context.getImageData(
        0,
        0,
        canvas.width,
        canvas.height,
      ).data;
      const filled: number[] = [];
      for (let y = 0; y < canvas.height; y += 2)
        for (let x = 0; x < canvas.width; x += 2)
          if (pixels[(y * canvas.width + x) * 4 + 3]! > 128) filled.push(x, y);
      const scale = width / canvas.width;
      const random = seeded(seed);
      const positions = new Float32Array(count * 3);
      const tones = new Float32Array(count);
      const many = Math.max(1, filled.length / 2);
      for (let index = 0; index < count; index += 1) {
        const pick = Math.floor(random() * many) * 2;
        const x = filled[pick] ?? canvas.width / 2;
        const y = filled[pick + 1] ?? canvas.height / 2;
        positions[index * 3] =
          (x - canvas.width / 2 + (random() - 0.5) * 2) * scale;
        positions[index * 3 + 1] =
          -(y - canvas.height / 2 + (random() - 0.5) * 2) * scale;
        positions[index * 3 + 2] = (random() - 0.5) * depth;
        tones[index] = x / canvas.width;
      }
      return { positions, tones };
    },

  /** A bar chart standing on y = 0 along x: one column per value (0–1 of `height`). Tone runs with height. */
  bars: (
    values: ReadonlyArray<number>,
    {
      width = 10,
      height = 4,
      depth = 0.5,
      fill = 0.6,
      seed = 9,
    }: {
      readonly width?: number;
      readonly height?: number;
      readonly depth?: number;
      readonly fill?: number;
      readonly seed?: number;
    } = {},
  ): Form => {
    const total = values.reduce((sum, value) => sum + Math.max(0.02, value), 0);
    const slot = width / values.length;
    return points((_, __, random) => {
      // Pick a column in proportion to its height, so taller bars are as dense as short ones.
      let pick = random() * total;
      let column = 0;
      while (
        column < values.length - 1 &&
        pick > Math.max(0.02, values[column]!)
      ) {
        pick -= Math.max(0.02, values[column]!);
        column += 1;
      }
      const tall = Math.max(0.02, values[column]!) * height;
      const y = random() * tall;
      return [
        (column + 0.5) * slot - width / 2 + (random() - 0.5) * slot * fill,
        y,
        (random() - 0.5) * depth,
        y / height,
      ];
    }, seed);
  },
} as const;

// ─── Shader ──────────────────────────────────────────────────────────────────

const noise = /* glsl */ `
vec4 permute(vec4 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + 2.0 * C.xxx;
  vec3 x3 = x0 - 1.0 + 3.0 * C.xxx;
  i = mod(i, 289.0);
  vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 1.0 / 7.0;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}`;

const vertex = /* glsl */ `
uniform float uMix;
uniform float uSpread;
uniform float uTime;
uniform float uSwirl;
uniform float uSize;
uniform float uScale;
uniform vec3 uPointer;
uniform float uReach;
uniform float uPush;
attribute vec3 aFrom;
attribute float aToneFrom;
attribute float aTone;
attribute float aSeed;
varying float vTone;
varying float vNear;
varying float vDepth;
${noise}
void main() {
  float local = clamp(uMix * (1.0 + uSpread) - aSeed * uSpread, 0.0, 1.0);
  // ease-in-out: these particles are already on screen, moving to a new place.
  float eased = local < 0.5 ? 4.0 * local * local * local : 1.0 - pow(-2.0 * local + 2.0, 3.0) / 2.0;
  vec3 p = mix(aFrom, position, eased);
  float flight = sin(3.14159265 * eased);
  vec3 q = p * 0.32 + vec3(aSeed * 0.3, 0.0, uTime * 0.1);
  vec3 drift = vec3(snoise(q), snoise(q + 17.3), snoise(q + 41.7));
  p += drift * (uSwirl * 0.45 + flight * 0.9);
  vec3 away = p - uPointer;
  float near = 1.0 - smoothstep(0.0, uReach, length(away));
  p += normalize(away + vec3(1e-4)) * near * near * uPush;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float scale = 0.45 + fract(aSeed * 91.7) * 1.1;
  gl_PointSize = uSize * scale * uScale / max(0.1, -mv.z) * (1.0 + near * 0.6);
  vTone = mix(aToneFrom, aTone, eased);
  vNear = near;
  vDepth = -mv.z;
}`;

const fragment = /* glsl */ `
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform vec3 uTorch;
uniform float uGain;
uniform float uOpacity;
varying float vTone;
varying float vNear;
varying float vDepth;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r = length(c);
  if (r > 0.5) discard;
#ifdef SOFT
  float alpha = pow(1.0 - r * 2.0, 1.7);
#else
  float alpha = smoothstep(0.5, 0.38, r);
#endif
  vec3 color = mix(uColorA, uColorB, clamp(vTone, 0.0, 1.0));
  color += uTorch * vNear * uGain;
  float haze = smoothstep(0.15, 1.2, vDepth);
  gl_FragColor = vec4(color, alpha * uOpacity * haze);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// ─── ParticleMorph ───────────────────────────────────────────────────────────

const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

/**
 * Up to 50k particles that morph from one form to the next as the deck moves: each shot's `form` names
 * a key of `forms`, and the particles fly there on a staggered ease-in-out, swirling on the way.
 * Shot `palette`, `swirl` and `spin` ease between slides too. Near the pointer the particles part and
 * light up, like a torch passing through dust.
 */
export function ParticleMorph({
  forms: shapes,
  form,
  count = 24000,
  size = 0.05,
  palette,
  swirl = 0.2,
  spin = 0,
  duration = timing.morph,
  spread = 0.4,
  reach = 1.4,
  push = 0.35,
  torch,
  gain = 0.9,
  opacity = 1,
  blending = 'additive',
  position,
  rotation,
}: {
  readonly forms: Readonly<Record<string, Form>>;
  /** Override the shot's form. */
  readonly form?: string;
  /** Number of particles, capped at 50k. */
  readonly count?: number;
  readonly size?: number;
  /** Defaults for when a shot does not say: the shot's `palette`, `swirl` and `spin` win. */
  readonly palette?: readonly [string, string];
  readonly swirl?: number;
  readonly spin?: number;
  /** Seconds a morph takes, end to end. */
  readonly duration?: number;
  /** 0 moves every particle together; 1 sends them one after another. */
  readonly spread?: number;
  /** How far the pointer's light reaches, in world units. */
  readonly reach?: number;
  /** How hard the pointer pushes particles aside (negative pulls them in). */
  readonly push?: number;
  /** Colour the pointer lights particles with; the shot's `light` or the accent otherwise. */
  readonly torch?: string;
  readonly gain?: number;
  readonly opacity?: number;
  /** `additive` glows on dark; `normal` draws solid dots, for light backgrounds. */
  readonly blending?: 'additive' | 'normal';
  readonly position?: readonly [number, number, number];
  readonly rotation?: readonly [number, number, number];
}) {
  const theme = useTheme();
  const shot = useShot();
  const mode = useMode();
  const still = useReducedMotion() ?? false;
  const pointer = usePointer();
  const { invalidate } = useThree();
  const total = Math.max(1, Math.min(50000, Math.round(count)));
  const keys = Object.keys(shapes);
  const wanted =
    form ??
    (shot.form !== undefined && shot.form in shapes
      ? (shot.form as string)
      : keys[0]!);
  const points = useRef<THREE.Points>(null);

  const geometry = useMemo(() => {
    const random = seeded(99);
    const made = new THREE.BufferGeometry();
    const zero = () => new Float32Array(total * 3);
    made.setAttribute('position', new THREE.BufferAttribute(zero(), 3));
    made.setAttribute('aFrom', new THREE.BufferAttribute(zero(), 3));
    made.setAttribute(
      'aTone',
      new THREE.BufferAttribute(new Float32Array(total), 1),
    );
    made.setAttribute(
      'aToneFrom',
      new THREE.BufferAttribute(new Float32Array(total), 1),
    );
    const seeds = new Float32Array(total);
    for (let index = 0; index < total; index += 1) seeds[index] = random();
    made.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    made.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    return made;
  }, [total]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        transparent: true,
        depthWrite: false,
        blending:
          blending === 'additive'
            ? THREE.AdditiveBlending
            : THREE.NormalBlending,
        defines: blending === 'additive' ? { SOFT: '' } : {},
        uniforms: {
          uMix: { value: 1 },
          uSpread: { value: spread },
          uTime: { value: 0 },
          uSwirl: { value: swirl },
          uSize: { value: size },
          uScale: { value: 500 },
          uPointer: { value: new THREE.Vector3(1e3, 1e3, 1e3) },
          uReach: { value: reach },
          uPush: { value: push },
          uColorA: { value: new THREE.Color() },
          uColorB: { value: new THREE.Color() },
          uTorch: { value: new THREE.Color() },
          uGain: { value: gain },
          uOpacity: { value: 0 },
        },
      }),
    [blending],
  );
  useEffect(() => () => material.dispose(), [material]);

  const live = useMemo(
    () => ({
      cache: new Map<string, FormData>(),
      shown: '' as string,
      mix: 1,
      swirl: { now: swirl, v: { v: 0 } },
      spinSpeed: { now: spin, v: { v: 0 } },
      unwind: { v: 0 },
      opacity: { now: 0, v: { v: 0 } },
      colorA: new THREE.Color(),
      colorB: new THREE.Color(),
      goalA: new THREE.Color(),
      goalB: new THREE.Color(),
      torch: new THREE.Color(),
      point: new THREE.Vector3(),
      first: true,
    }),
    [geometry],
  );

  // Morph to the wanted form once it is built.
  useEffect(() => {
    let cancelled = false;
    const build = async () => {
      let data = live.cache.get(wanted);
      if (data === undefined) {
        const make = shapes[wanted];
        if (make === undefined) return;
        data = await make(total);
        live.cache.set(wanted, data);
      }
      if (cancelled || live.shown === wanted) return;
      const to = geometry.getAttribute('position') as THREE.BufferAttribute;
      const from = geometry.getAttribute('aFrom') as THREE.BufferAttribute;
      const tone = geometry.getAttribute('aTone') as THREE.BufferAttribute;
      const toneFrom = geometry.getAttribute(
        'aToneFrom',
      ) as THREE.BufferAttribute;
      const seeds = geometry.getAttribute('aSeed') as THREE.BufferAttribute;
      const snap = live.first || mode === 'thumb';
      // Start each particle from where it is right now, so a morph cut short carries on smoothly.
      for (let index = 0; index < total; index += 1) {
        const local = Math.min(
          1,
          Math.max(
            0,
            live.mix * (1 + spread) - (seeds.array[index] as number) * spread,
          ),
        );
        const eased = snap ? 1 : easeInOut(local);
        for (let axis = 0; axis < 3; axis += 1) {
          const at = index * 3 + axis;
          const was =
            (from.array[at] as number) +
            ((to.array[at] as number) - (from.array[at] as number)) * eased;
          from.array[at] = snap ? data.positions[at]! : was;
          to.array[at] = data.positions[at]!;
        }
        const toneWas =
          (toneFrom.array[index] as number) +
          ((tone.array[index] as number) - (toneFrom.array[index] as number)) *
            eased;
        const toneNext = data.tones?.[index] ?? 0.5;
        toneFrom.array[index] = snap ? toneNext : toneWas;
        tone.array[index] = toneNext;
      }
      to.needsUpdate = true;
      from.needsUpdate = true;
      tone.needsUpdate = true;
      toneFrom.needsUpdate = true;
      live.mix = snap ? 1 : 0;
      live.shown = wanted;
      live.first = false;
      invalidate();
    };
    void build();
    return () => {
      cancelled = true;
    };
  }, [wanted, geometry, total]);

  // Build the other forms in the background, so the next morph starts on the key press.
  useEffect(() => {
    if (mode === 'thumb') return;
    const timer = setTimeout(async () => {
      for (const key of keys) {
        if (live.cache.has(key)) continue;
        live.cache.set(key, await shapes[key]!(total));
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [geometry, total]);

  const goalPalette = (shot.palette as readonly [string, string] | undefined) ??
    palette ?? [theme.accent2, theme.accent];
  const goalSwirl = (shot.swirl as number | undefined) ?? swirl;
  const goalSpin = (shot.spin as number | undefined) ?? spin;
  const torchColor =
    torch ?? (shot.light as string | undefined) ?? theme.accent;
  const goals = useRef({ goalPalette, goalSwirl, goalSpin, torchColor });
  goals.current = { goalPalette, goalSwirl, goalSpin, torchColor };

  useFrame(({ clock, camera, size: view, viewport }, delta) => {
    const dt = Math.min(delta, 1 / 20);
    const snap = mode === 'thumb';
    const uniforms = material.uniforms;
    const goal = goals.current;
    live.goalA.set(goal.goalPalette[0]);
    live.goalB.set(goal.goalPalette[1]);
    if (live.opacity.now === 0 && live.shown === '') {
      live.colorA.copy(live.goalA);
      live.colorB.copy(live.goalB);
      live.torch.set(goal.torchColor);
    }
    const blend = snap ? 1 : 1 - Math.exp(-dt * 2.5);
    live.colorA.lerp(live.goalA, blend);
    live.colorB.lerp(live.goalB, blend);
    live.torch.lerp(new THREE.Color(goal.torchColor), blend);
    const morphTime = still ? 0.35 : duration;
    live.mix = snap
      ? 1
      : Math.min(1, live.mix + dt / Math.max(0.01, morphTime));
    live.swirl.now = smoothDamp(
      live.swirl.now,
      still ? 0 : goal.goalSwirl,
      live.swirl.v,
      snap ? 0 : 0.8,
      dt,
    );
    live.spinSpeed.now = smoothDamp(
      live.spinSpeed.now,
      still ? 0 : goal.goalSpin,
      live.spinSpeed.v,
      snap ? 0 : 0.8,
      dt,
    );
    live.opacity.now = smoothDamp(
      live.opacity.now,
      live.shown === '' ? 0 : opacity,
      live.opacity.v,
      snap ? 0 : 0.4,
      dt,
    );
    const object = points.current;
    if (object) {
      if (goal.goalSpin !== 0 && !still)
        object.rotation.y += live.spinSpeed.now * dt;
      else {
        // Spin stopped: settle back to face the camera, the short way round.
        const turn = Math.PI * 2;
        const rest = Math.round(object.rotation.y / turn) * turn;
        object.rotation.y = smoothDamp(
          object.rotation.y,
          rest,
          live.unwind,
          snap ? 0 : 0.7,
          dt,
        );
      }
      pointerPoint(camera, pointer, live.point);
      object.updateMatrixWorld();
      object.worldToLocal(live.point);
      uniforms.uPointer!.value.copy(live.point);
    }
    uniforms.uMix!.value = live.mix;
    uniforms.uTime!.value = still ? 0 : clock.elapsedTime;
    uniforms.uSwirl!.value = live.swirl.now;
    uniforms.uSize!.value = size;
    uniforms.uScale!.value = (view.height * viewport.dpr) / 2;
    uniforms.uReach!.value = reach;
    uniforms.uPush!.value = snap ? 0 : push;
    uniforms.uSpread!.value = spread;
    uniforms.uGain!.value = gain;
    uniforms.uOpacity!.value = live.opacity.now;
    uniforms.uColorA!.value.copy(live.colorA);
    uniforms.uColorB!.value.copy(live.colorB);
    uniforms.uTorch!.value.copy(live.torch);
  });

  return (
    <points
      ref={points}
      geometry={geometry}
      material={material}
      {...(position ? { position: [...position] } : {})}
      {...(rotation ? { rotation: [...rotation] } : {})}
      frustumCulled={false}
    />
  );
}
