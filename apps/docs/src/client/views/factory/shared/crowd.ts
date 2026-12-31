import { type Colour, custom, type Hex } from '@kestack/film-toolkit';
import * as THREE from 'three';
import { stand } from './stand.ts';

export interface Thing {
  readonly x: number;
  readonly y?: number;
  readonly z: number;
  readonly turn?: number;
  readonly size: number | readonly [number, number, number];
  readonly colour?: Hex;
  readonly blooms?: Hex;
}

export const crowd = ({
  shape,
  colour,
  things,
  grown,
  during: [from, to] = [Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY],
  bloom,
  sway,
  moves = () => 0,
  glow,
  rough = 0.85,
  small = false,
  shades = true,
}: {
  readonly shape: THREE.BufferGeometry;
  readonly colour?: Colour | Hex;
  readonly things: readonly Thing[];
  readonly grown: (t: number, thing: Thing) => number;
  readonly bloom?: {
    readonly during: readonly [from: number, to: number];
    readonly at: (t: number, thing: Thing) => number;
  };
  readonly during?: readonly [from: number, to: number];
  readonly sway?: ((thing: Thing) => number) | undefined;
  readonly moves?: () => number;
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
      const [before, after] = (['colour', 'blooms'] as const).map((when) =>
        things.map(
          (thing) => new THREE.Color(thing[when] ?? thing.colour ?? '#ffffff'),
        ),
      ) as [THREE.Color[], THREE.Color[]];
      const between = new THREE.Color();
      const open = things.map(() => -1);
      let bloomed = Number.NaN;
      const dye = (at: number) => {
        if (!bloom) return;
        const t = Math.min(bloom.during[1], Math.max(bloom.during[0], at));
        if (t === bloomed) return;
        bloomed = t;
        let isNew = false;
        things.forEach((thing, i) => {
          const u = bloom.at(t, thing);
          if (u === open[i]) return;
          open[i] = u;
          isNew = true;
          mesh.setColorAt(i, between.lerpColors(before[i]!, after[i]!, u));
        });
        if (isNew) mesh.instanceColor!.needsUpdate = true;
      };
      const into = mesh.instanceMatrix.array;
      const last = things.map(() => -1);
      let drawn = Number.NaN;
      let moved = Number.NaN;
      const object = new THREE.Group();
      object.add(mesh);
      return {
        object,
        frame: (at) => {
          dye(at);
          const t = Math.min(to, Math.max(from, at));
          const moving = moves();
          const isStill = t === drawn && moving === moved;
          if (isStill && (!sway || !mesh.visible)) return;
          drawn = t;
          moved = moving;
          let isNew = false;
          let count = 0;
          things.forEach((thing, i) => {
            const u = isStill ? last[i]! : grown(t, thing);
            if (u > 0) count = i + 1;
            if (u === last[i] && (!sway || u === 0)) return;
            last[i] = u;
            isNew = true;
            const { x, y = 0, z, turn = 0, size } = thing;
            const [w, h, d] =
              typeof size === 'number' ? [size, size, size] : size;
            const big = Math.max(0.0001, u);
            stand(
              into,
              i,
              [x, y * big, z],
              [w * big, h * big, d * big],
              turn,
              sway?.(thing),
            );
          });
          mesh.count = count;
          mesh.visible = count > 0;
          if (isNew) mesh.instanceMatrix.needsUpdate = true;
        },
      };
    },
  });
