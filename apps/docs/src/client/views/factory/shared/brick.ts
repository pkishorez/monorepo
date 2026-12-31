import { custom, type Hex, slab } from '@kestack/film-toolkit';
import * as THREE from 'three';
import { lettering } from './liquid.ts';

export type Size = readonly [number, number, number];

const SUNK = 0.1;
const FINE = 0.5;

export const stretchy = (
  size: Size,
  edges: { readonly corner?: number; readonly edge?: number } = {},
) => {
  const shape = slab(size, { ...edges, fine: FINE });
  const at = shape.getAttribute('position');
  const from = Float32Array.from(at.array);
  let [w, h, d] = size;
  return {
    shape,
    to: ([wide, tall, deep]: Size) => {
      if (wide === w && tall === h && deep === d) return;
      [w, h, d] = [wide, tall, deep];
      const [dx, dy, dz] = [w - size[0], h - size[1], d - size[2]];
      for (let i = 0; i < at.count; i += 1) {
        const [x = 0, y = 0, z = 0] = from.subarray(i * 3, i * 3 + 3);
        at.setXYZ(
          i,
          x + (Math.sign(x) * dx) / 2,
          y > size[1] / 2 ? y + dy : y,
          z + (Math.sign(z) * dz) / 2,
        );
      }
      at.needsUpdate = true;
    },
  };
};

export interface Label {
  readonly text: string;
  readonly tall: number;
  readonly seen?: (t: number) => number;
  readonly middle?: number;
}

export const brick = ({
  size,
  sizeAt = () => size,
  colour,
  ink,
  glow,
  label: { text, tall, seen = () => 1, middle },
  corner = 0.5,
  edge = 0.24,
}: {
  readonly size: Size;
  readonly sizeAt?: (t: number) => Size;
  readonly colour: Hex;
  readonly ink: Hex;
  readonly glow?: (t: number) => number;
  readonly label: Label;
  readonly corner?: number;
  readonly edge?: number;
}) =>
  custom({
    size,
    colour,
    build: (workshop) => {
      const object = new THREE.Group();
      const sunk = ([w, h, d]: Size): Size => [w, h + SUNK, d];
      const body = stretchy(sunk(size), { corner, edge });
      const mesh = workshop.solid(body.shape, {
        colour,
        rough: 1,
        ...(glow ? { glow } : {}),
      });
      mesh.position.y = -SUNK;
      mesh.frustumCulled = false;
      const name = workshop.solid(lettering(text, tall, 0.16), {
        colour: ink,
        rough: 1,
        small: true,
      });
      name.frustumCulled = false;
      object.add(mesh, name);
      return {
        object,
        frame: (t) => {
          const now = sizeAt(t);
          body.to(sunk(now));
          const shown = seen(t);
          name.visible = shown > 0.01;
          name.scale.setScalar(Math.max(0.01, shown));
          name.position.set(
            0,
            (middle ?? now[1] / 2) - (tall / 2) * shown,
            now[2] / 2 + 0.03,
          );
        },
      };
    },
  });
