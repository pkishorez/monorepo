import { custom, type Hex } from '@kestack/film-toolkit';
import * as THREE from 'three';
import {
  cloud,
  COLOURS,
  crowd,
  dice,
  ease,
  flat,
  lump,
  mix,
  type Now,
  pop,
  type Put,
  type Shape,
  type Thing,
} from '../shared/index.ts';
import { HOMES } from '../town.ts';

const WIDE = 25;
const LOOK = (22 * Math.PI) / 180;
export const LAND = 0.8;
export const BEGINS = 7.12;

const GREENS = [
  COLOURS.green,
  '#b4c9c6',
  '#c9d8d7',
  '#a8c0bd',
  '#dde7e8',
] as const;
const BLOOMS = [COLOURS.clay, COLOURS.softOrange, COLOURS.softAmber] as const;
const PETALS = [COLOURS.clay, '#e2a18c', COLOURS.clay] as const;
const WALLS = [COLOURS.clay, '#eaeff4', '#f3f1ee'] as const;
const ROOFS = [
  COLOURS.orange,
  COLOURS.steel,
  COLOURS.softOrange,
  COLOURS.grey,
] as const;
const pathAt = (z: number) => 1.5 + Math.sin(z * 0.28) * 2.2;

const street = [
  ...[14, 19.5].map((z, i) => {
    const side = i % 2 ? 1 : -1;
    return { x: pathAt(z) + side * 2.1, z, turn: i % 2 ? 180 : 0 };
  }),
  { x: -18.2, z: 7.6, turn: 40 },
  { x: 19, z: 1.6, turn: 150 },
  { x: -12, z: 11, turn: 20 },
  { x: 11.6, z: 10, turn: 160 },
].map((spot) => ({ ...spot, size: 0.66 }));

export const LAMP_SPOTS = {
  wide: [
    { x: -10.8, z: 3.4, turn: 15, size: 1 },
    { x: 10.8, z: -0.6, turn: 175, size: 1 },
    ...street,
  ],
  tall: [
    { x: -6.8, z: 5, turn: 25, size: 1 },
    { x: 7.1, z: -4.6, turn: 170, size: 1 },
    ...street,
  ],
} as const;

const isFree = (x: number, z: number, room: number) =>
  !(Math.abs(x) < 8.3 + room && Math.abs(z) < 3.9 + room) &&
  !(z > 3 && Math.abs(x - pathAt(z)) < 1.1 + room * 0.6);

const covers = (x: number, z: number) =>
  HOMES.some((home) => {
    const [a, b] = [x - home.x, z - home.z];
    const front = a * Math.sin(LOOK) + b * Math.cos(LOOK);
    const side = Math.abs(a * Math.cos(LOOK) - b * Math.sin(LOOK));
    return front > 0 && front < 14 && side < 3.4;
  });
const hides = (x: number, z: number) =>
  x * Math.sin(LOOK) + z * Math.cos(LOOK) > 1 &&
  Math.abs(x * Math.cos(LOOK) - z * Math.sin(LOOK)) < 12.5;

export const growWorld = (put: Put, now: Now, shape: Shape) => {
  const roll = dice(11);
  const pick = <Value>(from: readonly Value[]) =>
    from[Math.floor(roll() * from.length)] as Value;

  const scatter = (
    count: number,
    room: number,
    gap: number,
    make: (x: number, z: number) => Thing,
    allowed: (x: number, z: number) => boolean = () => true,
    edge = WIDE - 1.2,
  ) => {
    const made: Thing[] = [];
    for (let tries = 0; made.length < count && tries < count * 30; tries += 1) {
      const angle = roll() * Math.PI * 2;
      const away = Math.sqrt(roll()) * edge;
      const [x, z] = [Math.sin(angle) * away, Math.cos(angle) * away];
      if (!isFree(x, z, room) || !allowed(x, z)) continue;
      if (HOMES.some((home) => Math.hypot(home.x - x, home.z - z) < 2.7 + room))
        continue;
      if (
        LAMP_SPOTS[shape].some(
          (lamp) => Math.hypot(lamp.x - x, lamp.z - z) < 0.7 + room,
        )
      )
        continue;
      if (gap && made.some((one) => Math.hypot(one.x - x, one.z - z) < gap))
        continue;
      made.push(make(x, z));
    }
    return made;
  };
  const grown = (t: number, { x, z }: Thing) => {
    const from = BEGINS + 0.1 + (Math.hypot(x, z) / WIDE) * 0.42;
    return t <= from ? 0 : pop(t, from, from + 0.26, 1.8);
  };
  const plant = (
    name: string,
    more: Omit<Parameters<typeof crowd>[0], 'grown'>,
    late = 0,
  ) => {
    put(
      name,
      crowd({ grown: (t, thing) => grown(t - late, thing), ...more }),
      (t) => ({
        y: LAND,
        scale: t > BEGINS ? 1 : 0,
      }),
    );
  };

  put(
    'island',
    custom({
      size: [WIDE * 2, LAND, WIDE * 2],
      build: (workshop) => {
        const edge = 0.42;
        const side = Array.from({ length: 9 }, (_, i) => {
          const a = (i / 8) * (Math.PI / 2);
          return new THREE.Vector2(
            WIDE - edge + Math.cos(a) * edge,
            LAND - edge + Math.sin(a) * edge,
          );
        });
        const object = new THREE.Group();
        object.add(
          workshop.solid(
            new THREE.LatheGeometry(
              [
                new THREE.Vector2(WIDE, -1),
                ...side,
                new THREE.Vector2(WIDE - edge - 0.01, LAND),
                new THREE.Vector2(0, LAND),
              ],
              128,
            ),
            { colour: COLOURS.softGreen, rough: 0.95 },
          ),
          workshop.solid(
            new THREE.CylinderGeometry(WIDE + 1.1, WIDE + 1.9, 0.6, 128),
            { colour: COLOURS.clay, rough: 0.95 },
          ),
        );
        return { object };
      },
    }),
    (t) => {
      const u = ease(t, BEGINS, BEGINS + 0.5);
      return { y: -1.1 * (1 - u), scale: t > BEGINS ? mix(0.36, 1, u) : 0 };
    },
  );

  const crown = flat([
    lump(0, 1.5, 0, 0.95),
    lump(0.55, 1.15, 0.25, 0.65),
    lump(-0.55, 1.2, -0.1, 0.7),
    lump(0.05, 1.1, -0.5, 0.65),
  ]);
  const trees = scatter(
    64,
    1.6,
    2.1,
    (x, z) => ({
      x,
      z,
      turn: roll() * 6,
      size: 1.25 + roll() * 0.9,
      colour: roll() < 0.2 ? pick(BLOOMS) : pick(GREENS),
    }),
    (x, z) => !hides(x, z) && !covers(x, z),
  );
  const sway = ({ x, z }: Thing) => Math.sin(now.clock * 1.1 + x + z) * 0.025;
  plant('crowns', { shape: crown, things: trees, sway });
  plant('trunks', {
    shape: new THREE.CylinderGeometry(0.11, 0.17, 1, 10).translate(0, 0.5, 0),
    colour: '#a59a92',
    things: trees,
  });
  plant('pines', {
    shape: flat(
      [0, 1, 2].map((i) =>
        new THREE.ConeGeometry(0.85 - i * 0.2, 1.15, 18).translate(
          0,
          0.95 + i * 0.62,
          0,
        ),
      ),
    ),
    things: scatter(
      26,
      1.8,
      1.8,
      (x, z) => ({
        x,
        z,
        size: 1.3 + roll() * 0.9,
        colour: pick([COLOURS.green, '#8aa8a4', '#b4c9c6'] as const),
      }),
      (x, z) => !hides(x, z) && !covers(x, z) && z < 2,
    ),
    sway,
  });
  plant('bushes', {
    shape: flat([
      lump(0, 0.35, 0, 0.5),
      lump(0.42, 0.25, 0.1, 0.36),
      lump(-0.4, 0.26, -0.05, 0.38),
    ]),
    things: scatter(70, 0.4, 1.3, (x, z) => ({
      x,
      z,
      turn: roll() * 6,
      size: 0.75 + roll() * 0.6,
      colour: pick(GREENS),
    })),
  });
  plant('grass', {
    small: true,
    shape: flat(
      Array.from({ length: 5 }, (_, i) =>
        new THREE.ConeGeometry(0.06, 0.5, 3, 1, true)
          .translate(0, 0.22, 0)
          .rotateZ((i - 2) * 0.24)
          .rotateY(i * 1.3),
      ),
    ),
    things: scatter(900, 0, 0, (x, z) => ({
      x,
      z,
      turn: roll() * 6,
      size: 0.7 + roll() * 0.7,
      colour: pick(['#e3ebf1', '#ffffff', '#cddae4'] as const),
    })),
  });
  const flowers = scatter(300, 0.1, 0.35, (x, z) => ({
    x,
    z,
    size: 0.8 + roll() * 0.6,
    colour: pick(PETALS),
  }));
  plant('petals', {
    small: true,
    shape: new THREE.SphereGeometry(0.2, 8, 5)
      .scale(1, 0.6, 1)
      .translate(0, 0.52, 0),
    things: flowers,
  });
  plant('stems', {
    small: true,
    shape: new THREE.CylinderGeometry(0.03, 0.03, 0.5, 3, 1, true).translate(
      0,
      0.25,
      0,
    ),
    colour: COLOURS.green,
    things: flowers,
  });
  plant('path', {
    small: true,
    shape: new THREE.CylinderGeometry(0.5, 0.54, 0.12, 24).translate(
      0,
      0.03,
      0,
    ),
    colour: '#ffffff',
    things: Array.from({ length: 17 }, (_, i) => {
      const z = 4.8 + i * 1.18;
      return {
        x: pathAt(z) + (i % 2 ? 0.28 : -0.28),
        z,
        turn: i,
        size: [1.5, 1, 1.05],
      };
    }),
  });

  const homes = HOMES.map((home, i) => ({
    ...home,
    wall: WALLS[i % WALLS.length] as Hex,
    roof: ROOFS[i % ROOFS.length] as Hex,
    turn: 0.3 - 0.35 * Math.sign(home.x),
  }));
  plant('homes', {
    shape: new THREE.BoxGeometry(4, 1, 3.6).translate(0, 0.5, 0),
    things: homes.map(({ x, z, tall, turn, wall }) => ({
      x,
      z,
      turn,
      size: [1, tall, 1],
      colour: wall,
    })),
  });
  const gable = new THREE.Shape();
  gable.moveTo(-2.35, 0);
  gable.lineTo(0, 1.8);
  gable.lineTo(2.35, 0);
  plant('roofs', {
    shape: new THREE.ExtrudeGeometry(gable, {
      depth: 4,
      bevelEnabled: false,
    }).translate(0, 0, -2),
    things: homes.map(({ x, z, tall, turn, roof }) => ({
      x,
      y: tall,
      z,
      turn,
      size: 1,
      colour: roof,
    })),
  });
  const beside = (
    { x, z, turn }: (typeof homes)[number],
    across: number,
    out: number,
  ) => ({
    x: x + Math.cos(turn) * across + Math.sin(turn) * out,
    z: z - Math.sin(turn) * across + Math.cos(turn) * out,
    turn,
  });
  plant(
    'panes',
    {
      small: true,
      shape: new THREE.BoxGeometry(0.72, 0.84, 0.08),
      colour: COLOURS.glass,
      glow: () => mix(0.05, 0.25, now.night),
      things: homes.flatMap((home) =>
        Array.from({ length: Math.floor((home.tall - 0.9) / 1.4) }, (_, row) =>
          [-1.2, 0, 1.2].flatMap((across) =>
            [1.81, -1.81].flatMap((out) =>
              row === 0 && across === 0 && out > 0
                ? []
                : [
                    {
                      ...beside(home, across, out),
                      y: 1.35 + row * 1.4,
                      size: 1,
                    },
                  ],
            ),
          ),
        ).flat(),
      ),
    },
    0.16,
  );
  plant(
    'doors',
    {
      small: true,
      shape: new THREE.BoxGeometry(0.86, 1.6, 0.1).translate(0, 0.8, 0),
      things: homes.map((home) => ({
        ...beside(home, 0, 1.81),
        size: 1,
        colour: home.roof,
      })),
    },
    0.16,
  );

  put(
    'windmills',
    custom({
      size: [4, 12, 4],
      build: (workshop) => {
        const object = new THREE.Group();
        const mills = (
          [
            [-15.5, -14.5, 11],
            [15, -15.5, 13],
          ] as const
        ).map(([x, z, tall], i) => {
          const mill = new THREE.Group();
          const tower = workshop.solid(
            new THREE.CylinderGeometry(0.16, 0.34, tall, 24).translate(
              0,
              tall / 2,
              0,
            ),
            { colour: '#ffffff' },
          );
          const sails = workshop.solid(
            flat([
              new THREE.SphereGeometry(0.34, 20, 14),
              ...[0, 1, 2].map((k) =>
                new THREE.SphereGeometry(1, 16, 12)
                  .scale(0.24, 2.3, 0.07)
                  .translate(0, 2.3, 0)
                  .rotateZ((k * Math.PI * 2) / 3),
              ),
            ]),
            { colour: '#ffffff' },
          );
          sails.position.set(0, tall, 0.5);
          mill.position.set(x, 0, z);
          mill.rotation.y = 0.3;
          mill.add(tower, sails);
          object.add(mill);
          return { mill, sails, i };
        });
        return {
          object,
          frame: (t) => {
            for (const { mill, sails, i } of mills) {
              const from = BEGINS + 0.42 + i * 0.06;
              mill.scale.setScalar(
                Math.max(0.0001, pop(t, from, from + 0.3, 0.9)),
              );
              mill.visible = t > from;
              sails.rotation.z = now.clock * (0.8 + i * 0.25);
            }
          },
        };
      },
    }),
    (t) => ({ y: LAND, scale: t > BEGINS ? 1 : 0 }),
  );

  const puffy = cloud();
  const clouds = (
    shape === 'wide'
      ? [
          [-21, 14, -6, 1.5],
          [-9, 18.5, -16, 1.25],
          [11, 17.5, -14, 1.5],
          [23, 13, -4, 1.3],
          [-30, 19, -22, 1.8],
          [33, 20, -24, 2],
          [1, 23, -30, 1.7],
        ]
      : [
          [-11, 19, -6, 1.5],
          [8, 25, -12, 1.7],
          [-4, 32, -16, 1.9],
          [13, 16, -8, 1.2],
          [12, 38, -20, 2],
          [-13, 42, -20, 1.6],
        ]
  ) as readonly (readonly [number, number, number, number])[];
  clouds.forEach(([x, y, z, size], i) => {
    put(
      `cloud ${i}`,
      custom({
        size: [1, 1, 1],
        build: (workshop) => ({
          object: workshop.solid(puffy, { colour: 'frame', rough: 1 }),
        }),
      }),
      (t) => {
        const from = BEGINS + 0.16 + i * 0.05;
        const u = ease(t, from, from + 0.55);
        return {
          x:
            x +
            Math.sign(x) * 16 * (1 - u) +
            Math.sin(now.clock * 0.09 + i) * 1.4,
          y: y + Math.sin(now.clock * 0.3 + i * 2) * 0.25,
          z,
          scale: t > from ? size * mix(0.3, 1, u) : 0,
        };
      },
    );
  });

  const balloons = (
    shape === 'wide'
      ? [
          [-14.5, 12.5, 2, COLOURS.orange, COLOURS.clay, 1],
          [19.5, 15.5, -9, COLOURS.steel, COLOURS.clay, 1.15],
        ]
      : [
          [-7, 20, 2, COLOURS.orange, COLOURS.clay, 1],
          [7, 30, -8, COLOURS.steel, COLOURS.clay, 1.2],
        ]
  ) as readonly (readonly [number, number, number, Hex, Hex, number])[];
  balloons.forEach(([x, y, z, first, second, size], i) => {
    put(
      `balloon ${i}`,
      custom({
        size: [4, 5, 4],
        build: (workshop) => {
          const gores = (odd: number) => {
            const shape = flat(
              Array.from(
                { length: 6 },
                (_, k) =>
                  new THREE.SphereGeometry(
                    2,
                    6,
                    28,
                    ((k * 2 + odd) * Math.PI) / 6,
                    Math.PI / 6,
                  ),
              ),
            );
            const at = shape.getAttribute('position');
            for (let j = 0; j < at.count; j += 1) {
              const below = Math.max(0, -at.getY(j) / 2);
              const slim = 1 - 0.32 * below;
              at.setXYZ(
                j,
                at.getX(j) * slim,
                at.getY(j) * (1 + 0.28 * below),
                at.getZ(j) * slim,
              );
            }
            return shape;
          };
          const object = new THREE.Group();
          object.add(
            workshop.solid(gores(0), {
              colour: first,
              glow: () => 0.1 * now.night,
            }),
            workshop.solid(gores(1), {
              colour: second,
              glow: () => 0.1 * now.night,
            }),
            workshop.solid(
              new THREE.BoxGeometry(0.8, 0.6, 0.8).translate(0, -3.7, 0),
              { colour: '#a59a92' },
            ),
            workshop.solid(
              flat(
                [
                  [1, 1],
                  [1, -1],
                  [-1, 1],
                  [-1, -1],
                ].map(([a = 0, b = 0]) =>
                  new THREE.CylinderGeometry(0.025, 0.025, 1.3, 5).translate(
                    a * 0.34,
                    -2.9,
                    b * 0.34,
                  ),
                ),
              ),
              { colour: '#a59a92' },
            ),
          );
          return { object };
        },
      }),
      (t) => {
        const from = BEGINS + 0.3 + i * 0.12;
        const u = ease(t, from, from + 0.6);
        return {
          x,
          y: mix(2, y, u) + Math.sin(now.clock * 0.5 + i * 2) * 0.35,
          z,
          turn: now.clock * 5,
          scale: size * pop(t, from, from + 0.3, 0.8),
        };
      },
    );
  });
};
