import { custom, type Hex, slab } from '@kestack/film-toolkit';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Size } from './brick.ts';

const joined = (shapes: readonly THREE.BufferGeometry[]) => {
  const flat = shapes.map((shape) =>
    shape.index ? shape.toNonIndexed() : shape,
  );
  return mergeGeometries(flat);
};

const placed = (
  [w, h, d]: Size,
  x: number,
  y: number,
  z: number,
  edge = 0.03,
) => new RoundedBoxGeometry(w, h, d, 1, edge).translate(x, y + h / 2, z);

export const sawtooth = ({
  wide,
  deep,
  tall,
  teeth,
  colour,
  glass: pane,
  glow,
}: {
  readonly wide: number;
  readonly deep: number;
  readonly tall: number;
  readonly teeth: number;
  readonly colour: Hex;
  readonly glass: Hex;
  readonly glow: (t: number) => number;
}) =>
  custom({
    size: [wide, tall, deep],
    build: (workshop) => {
      const each = wide / teeth;
      const outline = new THREE.Shape();
      outline.moveTo(-wide / 2, 0);
      for (let i = 0; i < teeth; i += 1) {
        const x = -wide / 2 + i * each;
        outline.lineTo(x + 0.02, tall);
        outline.lineTo(x + 0.14, tall);
        outline.lineTo(x + each, 0.22);
      }
      outline.lineTo(wide / 2, 0);
      const roof = new THREE.ExtrudeGeometry(outline, {
        depth: deep - 0.08,
        bevelSize: 0.03,
        bevelThickness: 0.04,
        bevelSegments: 3,
      }).translate(0, 0, -deep / 2 + 0.04);
      const panes = Array.from({ length: teeth }, (_, i) =>
        placed(
          [0.05, tall * 0.62, deep * 0.9],
          -wide / 2 + i * each - 0.03,
          tall * 0.26,
          0,
          0.01,
        ),
      );
      const object = new THREE.Group();
      const shell = workshop.solid(roof, { colour, rough: 1 });
      const glass = workshop.solid(joined(panes), { colour: pane, glow });
      object.add(shell, glass);
      return { object };
    },
  });

type Plate = readonly [wide: number, tall: number, x: number, y: number];

const plates = (all: readonly Plate[], out: number, corner: number) =>
  joined(
    all.map(([w, h, x, y]) =>
      slab([w, 0.08, h], {
        corner: Math.min(corner, h / 2),
        edge: 0.03,
        fine: 0.35,
      })
        .rotateX(Math.PI / 2)
        .translate(x, y, out),
    ),
  );

const SCREENS = {
  Web: {
    glass: [[2.5, 1.36, 0, 0.72]],
    marks: [
      [0.13, 0.13, -1.03, 1.2],
      [0.13, 0.13, -0.8, 1.2],
      [1.5, 0.13, 0.3, 1.2],
    ],
  },
  Mobile: {
    glass: [[0.86, 1.44, 0, 0.72]],
    marks: [[0.3, 0.07, 0, 0.16]],
  },
  Desktop: {
    glass: [
      [2.1, 1.12, 0, 0.88],
      [0.3, 0.3, 0, 0.2],
      [0.96, 0.11, 0, 0.055],
    ],
    marks: [],
  },
  CLI: {
    glass: [[2.5, 1.36, 0, 0.72]],
    marks: [[0.5, 0.11, 0.02, 0.5]],
  },
} as const satisfies Record<
  string,
  { readonly glass: readonly Plate[]; readonly marks: readonly Plate[] }
>;

const prompt = () =>
  [-1, 1].map((side) =>
    slab([0.42, 0.08, 0.11], { corner: 0.05, edge: 0.03, fine: 0.2 })
      .rotateX(Math.PI / 2)
      .rotateZ(side * -0.7)
      .translate(-0.62, 0.72 + side * 0.13, 0.07),
  );

export const screen = ({
  of,
  colour,
  mark,
  glow,
}: {
  readonly of: keyof typeof SCREENS;
  readonly colour: Hex;
  readonly mark: Hex;
  readonly glow: (t: number) => number;
}) =>
  custom({
    size: [2.5, 1.44, 0.16],
    build: (workshop) => {
      const { glass, marks } = SCREENS[of];
      const details = [
        ...(marks.length ? [plates(marks, 0.07, 0.06)] : []),
        ...(of === 'CLI' ? prompt() : []),
      ];
      const object = new THREE.Group();
      object.add(workshop.solid(plates(glass, 0, 0.18), { colour, glow }));
      if (details.length)
        object.add(
          workshop.solid(joined(details), { colour: mark, small: true }),
        );
      return { object };
    },
  });
