import { custom, type Hex } from '@kestack/film-toolkit';
import * as THREE from 'three';
import { COLOURS } from './palette.ts';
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
  grown,
  colour = COLOURS.clay,
  glass: pane = COLOURS.cream,
  glow,
}: {
  readonly wide: number;
  readonly deep: number;
  readonly tall: number;
  readonly teeth: number;
  readonly grown?: (t: number) => number;
  readonly colour?: Hex;
  readonly glass?: Hex;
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
      return {
        object,
        frame: (t) => {
          object.scale.y = Math.max(0.001, grown?.(t) ?? 1);
        },
      };
    },
  });

export const windows = ({
  columns,
  rows = 1,
  gap,
  pane,
  colour = COLOURS.cream,
  glow,
}: {
  readonly columns: number;
  readonly rows?: number;
  readonly gap: readonly [number, number];
  readonly pane: readonly [number, number];
  readonly colour?: Hex;
  readonly glow: (t: number) => number;
}) =>
  custom({
    size: [columns * gap[0], rows * gap[1], 0.1],
    build: (workshop) => {
      const panes = Array.from({ length: columns * rows }, (_, i) =>
        placed(
          [pane[0], pane[1], 0.06],
          ((i % columns) - (columns - 1) / 2) * gap[0],
          Math.floor(i / columns) * gap[1],
          0,
          0.012,
        ),
      );
      return {
        object: workshop.solid(joined(panes), { colour, glow }),
      };
    },
  });
