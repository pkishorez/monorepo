import * as THREE from 'three';
import {
  COLOURS,
  crowd,
  flat,
  MINE,
  mix,
  type Now,
  type Put,
} from '../../shared/index.ts';
import { type Building, type City, farOf, grown, LAND, PLATE } from './plan.ts';

const STOREY = 1.5;
const SEES = 100;

const plate = () => {
  const half = PLATE / 2 - 0.1;
  const round = 2.4;
  const shape = new THREE.Shape();
  shape.moveTo(-half + round, -half);
  shape.lineTo(half - round, -half);
  shape.quadraticCurveTo(half, -half, half, -half + round);
  shape.lineTo(half, half - round);
  shape.quadraticCurveTo(half, half, half - round, half);
  shape.lineTo(-half + round, half);
  shape.quadraticCurveTo(-half, half, -half, half - round);
  shape.lineTo(-half, -half + round);
  shape.quadraticCurveTo(-half, -half, -half + round, -half);
  return flat([
    new THREE.ExtrudeGeometry(shape, {
      depth: LAND - 0.1,
      bevelThickness: 0.1,
      bevelSize: 0.1,
      bevelSegments: 2,
      curveSegments: 6,
    }).rotateX(-Math.PI / 2),
  ]);
};

const gable = () => {
  const shape = new THREE.Shape();
  shape.moveTo(-0.58, 0);
  shape.lineTo(0, 1.9);
  shape.lineTo(0.58, 0);
  return new THREE.ExtrudeGeometry(shape, {
    depth: 1.12,
    bevelEnabled: false,
  }).translate(0, 0, -0.56);
};

const storey = () =>
  flat(
    [0, 1, 2, 3].flatMap((side) =>
      [-0.29, 0, 0.29].map((across) =>
        new THREE.PlaneGeometry(0.17, 0.82)
          .translate(across, 0, 0.51)
          .rotateY((side * Math.PI) / 2),
      ),
    ),
  );

const sizeOf = ({ wide, deep }: Building, tall: number) =>
  [wide, tall, deep] as const;

export const raiseBuildings = (
  put: Put,
  { blocks, buildings }: City,
  now: Now,
) => {
  put(
    'plates',
    crowd({
      shape: plate(),
      colour: COLOURS.snow,
      rough: 0.95,
      grown,
      things: blocks.map((block) => ({ ...block, size: 1 })),
    }),
    () => ({}),
  );
  const stand = (
    name: string,
    more: Omit<Parameters<typeof crowd>[0], 'grown'>,
  ) => {
    put(name, crowd({ grown, ...more }), () => ({ y: LAND }));
  };
  stand('walls', {
    shape: new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
    things: buildings.map((one) => ({
      ...one,
      size: sizeOf(one, one.tall),
      colour: one.wall,
    })),
  });
  stand('gables', {
    shape: gable(),
    things: buildings
      .filter(({ kind, name }) => kind === 'house' && !name)
      .map((one) => ({
        ...one,
        y: one.tall,
        size: sizeOf(one, 1),
        colour: one.roof,
      })),
  });
  stand('app roofs', {
    shape: gable(),
    colour: MINE.soft,
    things: buildings
      .filter(({ name }) => name)
      .map((one) => ({ ...one, y: one.tall, size: sizeOf(one, 1) })),
  });
  stand('caps', {
    shape: flat([
      new THREE.BoxGeometry(1.1, 0.4, 1.1).translate(0, 0.1, 0),
      new THREE.BoxGeometry(0.34, 1, 0.34).translate(0.16, 0.6, -0.14),
    ]),
    things: buildings
      .filter(({ kind }) => kind === 'block')
      .map((one) => ({
        ...one,
        y: one.tall,
        size: sizeOf(one, 1),
        colour: one.roof,
      })),
  });
  stand('windows', {
    small: true,
    shape: storey(),
    glow: () => mix(0.03, 0.8, now.night),
    things: buildings
      .filter((one) => farOf(one) < SEES)
      .flatMap((one) =>
        Array.from(
          { length: Math.floor((one.tall - 0.5) / STOREY) },
          (_, row) => ({
            ...one,
            y: 1.35 + row * STOREY,
            size: sizeOf(one, 1),
            colour: one.lit,
          }),
        ),
      ),
  });
};
