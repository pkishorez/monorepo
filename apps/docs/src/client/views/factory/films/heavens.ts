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
  facing,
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

type Cloud = readonly [side: number, y: number, back: number, size: number];

const CLOUDS = {
  wide: [
    { near: [-11.6, 9.8, 12, 0.62], far: [-17.2, 14, 13.4, 1.5] },
    { near: [4.6, 10, 11, 0.6], far: [-2.3, 16.5, 18.2, 1.25] },
    { near: [-15.5, 6.6, 15, 0.8], far: [-19.6, 19, 31.6, 1.8] },
    { near: [5.6, 11.8, 16, 0.62], far: [13.6, 16.5, 9.6, 1.4] },
    { near: [17, 11.4, 17, 0.85], far: [27.3, 11.5, -4.6, 1.3] },
    { near: [-3.4, 13.2, 19, 0.7], far: [12.2, 19, 27.4, 1.7] },
    { near: [23, 7.6, 20, 0.9], far: [39.6, 20, 9.9, 2] },
  ],
  tall: [
    { near: [-6.4, 13.6, 10, 0.75], far: [-8, 19, 9.7, 1.5] },
    { near: [0.6, 19, 12, 0.7], far: [11.9, 25, 8.1, 1.7] },
    { near: [-8.6, 22.6, 14, 0.8], far: [2.3, 32, 16.3, 1.9] },
    { near: [8.4, 11, 11, 0.62], far: [15, 16, 2.6, 1.2] },
    { near: [10.6, 21, 16, 0.8], far: [18.6, 38, 14, 2] },
    { near: [3.4, 26.4, 18, 0.8], far: [-4.6, 42, 23.4, 1.6] },
  ],
} as const satisfies Record<
  Shape,
  readonly { readonly near: Cloud; readonly far: Cloud }[]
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
  const hang = facing(put);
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
  hang(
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
  hang(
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

  const puffy = cloud();
  CLOUDS[shape].forEach((cloudAt, i) => {
    hang(
      `cloud ${i}`,
      custom({
        size: [1, 1, 1],
        build: (workshop) => ({
          object: workshop.solid(puffy, {
            colour: 'frame',
            rough: 1,
            glow: () => 0.14,
          }),
        }),
      }),
      (t) => {
        const u = outside(t);
        const climb = 3 * (ease(t, 0, 7) - 1) * (1 - u);
        const [side, y, back, size] = cloudAt.near.map((from, k) =>
          mix(from, cloudAt.far[k] ?? from, u),
        ) as [number, number, number, number];
        const across = side + Math.sin(now.clock * 0.09 + i) * 1.1;
        return {
          x: across * Math.cos(LOOK) - back * Math.sin(LOOK),
          y: y + climb + Math.sin(now.clock * 0.3 + i * 2) * 0.18,
          z: -across * Math.sin(LOOK) - back * Math.cos(LOOK),
          turn: 22,
          scale: size,
        };
      },
    );
  });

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
            new THREE.OctahedronGeometry(0.085, 1),
            flakes.length * 2,
            {
              colour: COLOURS.flake,
              glow: () => mix(0.35, 0.75, now.night),
              small: true,
            },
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
