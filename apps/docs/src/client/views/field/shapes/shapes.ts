import { cloud } from './shared/pen/index.ts';
import type { Baked, Cloud, Label, V3 } from './shared/pen/index.ts';
import {
  actor,
  actorLabels,
  compose,
  composeLabels,
  drift,
  lineage,
  lineageLabels,
  renders,
  rewind,
  rewindLabels,
  states,
  statesLabels,
} from './kabuki/index.ts';
import {
  auth,
  authLabels,
  hero,
  kabuki,
  kabukiLabels,
  outro,
  outroLabels,
  std,
  stdLabels,
} from './stack/index.ts';
import {
  adapters,
  adaptersLabels,
  entities,
  entitiesLabels,
  oneTable,
  oneTableLabels,
  versions,
  versionsLabels,
} from './std-toolkit/index.ts';
import {
  density,
  densityLabels,
  layers,
  layersLabels,
  shell,
  shellLabels,
  themes,
  themesLabels,
} from './web-platform/index.ts';
import { dust } from './shared/pen/index.ts';

export type Look = {
  readonly spin: number;
  readonly sway: number;
  readonly tilt: number;
  readonly roll: number;
  readonly tint: V3;
  readonly dust: number;
  readonly haze: number;
  readonly grid: number;
};

type Shape = {
  readonly draw: (c: Cloud) => void;
  readonly look: Look;
  readonly labels?: readonly Label[];
  readonly most?: number;
};

const look = (l: Partial<Look>): Look => ({
  spin: 0,
  sway: 0.3,
  tilt: 0.1,
  roll: 0,
  tint: [1, 1, 1],
  dust: 0.2,
  haze: 0.12,
  grid: 1,
  ...l,
});

const diagram = look({ sway: 0.1, tilt: 0.05, dust: 0.1, haze: 0.3 });

const SHAPES = {
  hero: {
    draw: hero,
    look: look({ spin: 0.08, sway: 0, tilt: 0.4, roll: -0.16, dust: 0.22 }),
  },
  kabuki: {
    draw: kabuki,
    labels: kabukiLabels,
    look: look({ spin: 0.12, sway: 0, tilt: 0.24, tint: [1, 0.96, 0.9] }),
  },
  std: {
    draw: std,
    labels: stdLabels,
    look: look({ sway: 0.26, tilt: 0.12, tint: [0.92, 0.98, 1] }),
  },
  auth: {
    draw: auth,
    labels: authLabels,
    look: look({ sway: 0.3, tilt: 0.08, tint: [1, 0.97, 0.9] }),
  },
  outro: {
    draw: outro,
    labels: outroLabels,
    look: look({ sway: 0.18, tilt: 0.1, dust: 0.12, haze: 0.2 }),
  },

  drift: { draw: drift, look: look({ sway: 0, tilt: 0, haze: 0, grid: 0 }) },
  actor: { draw: actor, labels: actorLabels, look: diagram },
  states: { draw: states, labels: statesLabels, look: diagram },
  compose: { draw: compose, labels: composeLabels, look: diagram },
  renders: { draw: renders, look: diagram },
  rewind: { draw: rewind, labels: rewindLabels, look: diagram },
  lineage: {
    draw: lineage,
    labels: lineageLabels,
    most: 7,
    look: diagram,
  },

  versions: { draw: versions, labels: versionsLabels, look: diagram },
  entities: { draw: entities, labels: entitiesLabels, look: diagram },
  oneTable: { draw: oneTable, labels: oneTableLabels, look: diagram },
  adapters: { draw: adapters, labels: adaptersLabels, look: diagram },

  layers: { draw: layers, labels: layersLabels, look: diagram },
  themes: { draw: themes, labels: themesLabels, look: diagram },
  density: { draw: density, labels: densityLabels, look: diagram },
  shell: { draw: shell, labels: shellLabels, look: diagram },
} as const satisfies Record<string, Shape>;

export type ShapeName = keyof typeof SHAPES;

export const SHAPE_NAMES = Object.keys(SHAPES) as ShapeName[];

export function shapeOf(name: string | undefined): ShapeName {
  return name !== undefined && name in SHAPES ? (name as ShapeName) : 'hero';
}

export function lookOf(name: ShapeName): Look {
  return SHAPES[name].look;
}

export function labelsOf(name: ShapeName): {
  readonly labels: readonly Label[];
  readonly most: number;
} {
  const shape: Shape = SHAPES[name];
  return { labels: shape.labels ?? [], most: shape.most ?? 5 };
}

export function bake(name: ShapeName, n: number): Baked {
  const shape: Shape = SHAPES[name];
  const seed = SHAPE_NAMES.indexOf(name) * 7919 + 17;
  const probe = cloud(n, seed, n * 4);
  shape.draw(probe.cloud);
  const used = probe.take().count;
  const drawn = cloud((n * n * (1 - shape.look.haze)) / used, seed, n);
  shape.draw(drawn.cloud);
  dust(drawn.cloud, drawn.cloud.left(), 1.35, shape.look.dust);
  const { pos, aux } = drawn.take();

  const random = drawn.cloud.random;
  const keys = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    keys[i] =
      pos[o]! +
      pos[o + 1]! * 0.3 +
      pos[o + 2]! * 0.15 +
      (random() - 0.5) * 0.12;
  }
  const order = Array.from({ length: n }, (_, i) => i).sort(
    (a, b) => keys[a]! - keys[b]!,
  );
  const sortedPos = new Float32Array(n * 4);
  const sortedAux = new Float32Array(n * 4);
  order.forEach((from, to) => {
    sortedPos.set(pos.subarray(from * 4, from * 4 + 4), to * 4);
    sortedAux.set(aux.subarray(from * 4, from * 4 + 4), to * 4);
  });
  return { pos: sortedPos, aux: sortedAux };
}
