import { type Colour, custom, type Hex } from '@kestack/film-toolkit';
import * as THREE from 'three';

export interface Thing {
  readonly x: number;
  readonly y?: number;
  readonly z: number;
  readonly turn?: number;
  readonly size: number | readonly [number, number, number];
  readonly colour?: Hex;
}

export const crowd = ({
  shape,
  colour,
  things,
  grown,
  sway,
  glow,
  rough = 0.85,
  small = false,
  shades = true,
}: {
  readonly shape: THREE.BufferGeometry;
  readonly colour?: Colour | Hex;
  readonly things: readonly Thing[];
  readonly grown: (t: number, thing: Thing) => number;
  readonly sway?: (thing: Thing) => number;
  readonly glow?: (t: number) => number;
  readonly rough?: number;
  readonly small?: boolean;
  readonly shades?: boolean;
}) =>
  custom({
    size: [1, 1, 1],
    build: (workshop) => {
      const mesh = workshop.many(shape, things.length, {
        colour: colour ?? '#ffffff',
        rough,
        small,
        shades,
        ...(glow ? { glow } : {}),
      });
      if (!colour)
        things.forEach((thing, i) => {
          mesh.setColorAt(i, new THREE.Color(thing.colour));
        });
      const spot = new THREE.Object3D();
      const last = things.map(() => -1);
      let drawn = Number.NaN;
      const object = new THREE.Group();
      object.add(mesh);
      return {
        object,
        frame: (t) => {
          if (t === drawn && !sway) return;
          drawn = t;
          let moved = false;
          let count = 0;
          things.forEach((thing, i) => {
            const u = grown(t, thing);
            if (u > 0) count = i + 1;
            if (u === last[i] && (!sway || u === 0)) return;
            last[i] = u;
            moved = true;
            const { x, y = 0, z, turn = 0, size } = thing;
            const [w, h, d] =
              typeof size === 'number' ? [size, size, size] : size;
            const big = Math.max(0.0001, u);
            spot.position.set(x, y * big, z);
            spot.rotation.set(0, turn, sway?.(thing) ?? 0);
            spot.scale.set(w * big, h * big, d * big);
            spot.updateMatrix();
            mesh.setMatrixAt(i, spot.matrix);
          });
          mesh.count = count;
          mesh.visible = count > 0;
          if (moved) mesh.instanceMatrix.needsUpdate = true;
        },
      };
    },
  });
