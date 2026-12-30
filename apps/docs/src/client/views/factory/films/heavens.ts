import { custom } from '@kestack/film-toolkit';
import * as THREE from 'three';
import {
  cloud,
  COLOURS,
  crowd,
  dice,
  ease,
  flat,
  mix,
  type Now,
  type Put,
  type Shape,
  star,
} from '../shared/index.ts';
import { BEGINS } from './world.ts';

interface Path {
  readonly middle: number;
  readonly half: number;
  readonly top: number;
  readonly drop: number;
  readonly z: number;
  readonly sun: number;
  readonly moon: number;
}

const SKY = {
  wide: {
    near: {
      middle: -7.8,
      half: 18.5,
      top: 6.2,
      drop: 2.6,
      z: -17,
      sun: -0.6,
      moon: 0.62,
    },
    far: {
      middle: -22,
      half: 41,
      top: 18,
      drop: 6,
      z: -32,
      sun: -0.6,
      moon: 0.41,
    },
    big: 1,
  },
  tall: {
    near: {
      middle: -5.4,
      half: 11,
      top: 15,
      drop: 3,
      z: -14,
      sun: -0.3,
      moon: 0.5,
    },
    far: {
      middle: -8.7,
      half: 27,
      top: 37,
      drop: 8,
      z: -22,
      sun: -0.3,
      moon: 0.5,
    },
    big: 0.8,
  },
} as const satisfies Record<
  Shape,
  {
    readonly near: Path;
    readonly far: Path;
    readonly big: number;
  }
>;

const GONE = 2;
const SNOW = 34;
const LOOK = (22 * Math.PI) / 180;

const craters = () => {
  const shapes = new THREE.Group();
  for (const [x, y, size] of [
    [-0.42, 0.3, 0.42],
    [0.35, 0.5, 0.26],
    [0.4, -0.3, 0.5],
    [-0.3, -0.5, 0.24],
  ] as const) {
    const z = Math.sqrt(1.7 ** 2 - (x * 1.7) ** 2 - (y * 1.7) ** 2);
    const mark = new THREE.Mesh(new THREE.SphereGeometry(size, 24, 16));
    mark.position.set(x * 1.7, y * 1.7, z);
    mark.lookAt(x * 4, y * 4, z * 4);
    mark.scale.z = 0.12;
    mark.updateMatrix();
    shapes.add(mark);
  }
  return shapes.children.map((mark) =>
    (mark as THREE.Mesh).geometry.applyMatrix4(mark.matrix),
  );
};

export const openHeavens = (put: Put, now: Now, shape: Shape) => {
  const { near, far, big } = SKY[shape];
  const outside = (t: number) => ease(t, BEGINS - 0.1, BEGINS + 0.8);
  const orbit = (across: (path: Path) => number) => (t: number) => {
    const u = outside(t);
    const s = mix(across(near), across(far), u);
    const heightOn = ({ top, drop }: Path) => top - drop * s * s;
    return {
      x: mix(near.middle + near.half * s, far.middle + far.half * s, u),
      y: mix(heightOn(near), heightOn(far), u),
      z: mix(near.z, far.z, u),
      scale: Math.abs(s) >= GONE ? 0 : big * mix(1, 1.9, u),
      turn: 22,
    };
  };
  put(
    'sun',
    star({
      radius: 1.7,
      reach: 8,
      top: COLOURS.softCream,
      bottom: COLOURS.cream,
      shine: COLOURS.softCream,
      shown: 0.5,
    }),
    orbit(({ sun }) => mix(sun, GONE, ease(now.night, 0, 0.62))),
  );
  put(
    'moon',
    star({
      radius: 1.7,
      reach: 7,
      top: '#ffffff',
      bottom: '#dcdad5',
      shine: COLOURS.moonlight,
      shown: 0.42,
      marks: { shape: flat(craters()), colour: '#d3d1cd' },
    }),
    orbit(({ moon }) => mix(-GONE, moon, ease(now.night, 0.36, 1))),
  );

  const roll = dice(5);
  const stars = Array.from({ length: 120 }, () => {
    const angle = roll() * Math.PI * 2;
    const away = 30 + roll() * 18;
    const isBehind = Math.cos(angle) < -0.3;
    return {
      x: Math.sin(angle) * away,
      y: (isBehind ? 5 : 20) + roll() * (shape === 'wide' ? 26 : 44),
      z: Math.cos(angle) * away,
      size: 0.5 + roll() * 0.9,
      late: 0.55 + roll() * 0.35,
      beat: roll() * 6,
    };
  });
  put(
    'stars',
    custom({
      size: [1, 1, 1],
      build: (workshop) => {
        const mesh = workshop.many(
          new THREE.OctahedronGeometry(0.11, 1),
          stars.length,
          { colour: '#ffffff', glow: () => 1, small: true },
        );
        const spot = new THREE.Object3D();
        const object = new THREE.Group();
        object.add(mesh);
        return {
          object,
          frame: () => {
            stars.forEach(({ x, y, z, size, late, beat }, i) => {
              const seen = ease(now.night, late, late + 0.1);
              const winks = 0.8 + 0.2 * Math.sin(now.clock * 1.6 + beat);
              spot.position.set(x, y, z);
              spot.scale.setScalar(Math.max(0.0001, size * seen * winks));
              spot.updateMatrix();
              mesh.setMatrixAt(i, spot.matrix);
            });
            mesh.instanceMatrix.needsUpdate = true;
          },
        };
      },
    }),
    () => ({ scale: now.night > 0.5 ? 1 : 0 }),
  );

  const sheets = [0.8, 1.15, 1.5].map((pace, i) => ({
    pace,
    late: i * 2.1,
    flakes: Array.from({ length: 130 }, () => {
      const [side, front] = [(roll() - 0.5) * 66, mix(-34, 6, roll())];
      return {
        x: side * Math.cos(LOOK) + front * Math.sin(LOOK),
        y: roll() * SNOW,
        z: front * Math.cos(LOOK) - side * Math.sin(LOOK),
        size: 0.5 + roll() * 0.8,
      };
    }),
  }));
  put(
    'snow',
    custom({
      size: [1, 1, 1],
      build: (workshop) => {
        const object = new THREE.Group();
        const spot = new THREE.Matrix4();
        const falls = sheets.map(({ pace, late, flakes }) => {
          const mesh = workshop.many(
            new THREE.OctahedronGeometry(0.06, 1),
            flakes.length * 2,
            { colour: '#fffffe', glow: () => 0.75, small: true },
          );
          flakes.forEach(({ x, y, z, size }, i) => {
            for (const copy of [0, 1])
              mesh.setMatrixAt(
                i * 2 + copy,
                spot
                  .makeScale(size, size, size)
                  .setPosition(x, y + copy * SNOW, z),
              );
          });
          object.add(mesh);
          return { mesh, pace, late };
        });
        return {
          object,
          frame: () => {
            for (const { mesh, pace, late } of falls)
              mesh.position.set(
                Math.sin(now.clock * 0.4 + late) * 0.9,
                -((now.clock * pace + late * 5) % SNOW),
                Math.cos(now.clock * 0.3 + late) * 0.6,
              );
          },
        };
      },
    }),
    () => ({}),
  );

  const bank = Array.from({ length: 34 }, (_, i) => {
    const angle = Math.PI * mix(0.36, 1.64, (i + roll() * 0.8) / 34);
    const away = mix(15.5, 25, roll());
    return {
      x: Math.sin(angle) * away * 1.15,
      y: 0,
      z: Math.cos(angle) * away * 0.85,
      turn: roll() * 6,
      size: 0.75 + roll() * 0.95,
    };
  });
  put(
    'cloud bank',
    crowd({
      shape: cloud(2),
      colour: 'frame',
      rough: 1,
      things: bank,
      grown: () => 1,
      sway: ({ x, z }) => Math.sin(now.clock * 0.4 + x + z) * 0.04,
    }),
    (t) => {
      const gone = ease(t, BEGINS - 0.3, BEGINS + 0.35);
      return {
        x: Math.sin(now.clock * 0.12) * 0.5,
        y: 0.25 + Math.sin(now.clock * 0.35) * 0.12 - gone * 5,
        scale: gone === 1 ? 0 : mix(1, 1.5, gone),
      };
    },
  );
};
