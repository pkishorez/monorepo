import { custom, type Hex } from '@kestack/film-toolkit';
import * as THREE from 'three';
import { hang, type Place } from './hang.ts';
import { COLOURS, SUN } from './palette.ts';

type Workshop = Parameters<Parameters<typeof custom>[0]['build']>[0];

const painted = (
  paint: (pen: CanvasRenderingContext2D) => void,
  sharp = 128,
) => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = sharp;
  const pen = canvas.getContext('2d');
  if (pen) {
    paint(pen);
    pen.fillRect(0, 0, sharp, sharp);
  }
  return new THREE.CanvasTexture(canvas);
};
const fadingOut = () =>
  painted((pen) => {
    const round = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (let i = 0; i <= 10; i += 1)
      round.addColorStop(i / 10, `rgb(255 255 255 / ${(1 - i / 10) ** 2.4})`);
    pen.fillStyle = round;
  });
const shaded = (top: Hex, bottom: Hex) =>
  painted((pen) => {
    const down = pen.createLinearGradient(0, 16, 0, 112);
    down.addColorStop(0, top);
    down.addColorStop(1, bottom);
    pen.fillStyle = down;
  });

const aura = (
  { print }: Workshop,
  map: THREE.Texture,
  reach: number,
  colour: Hex,
) => {
  const light = print(
    new THREE.PlaneGeometry(reach * 2, reach * 2),
    { as: 'ink', map },
    colour,
  );
  light.onBeforeRender = (_, __, eye) => {
    light.quaternion.copy(eye.quaternion);
  };
  light.renderOrder = 2;
  return light;
};

export const bulb = ({
  radius,
  reach,
  colour,
  shine,
  shown,
}: {
  readonly radius: number;
  readonly reach: number;
  readonly colour: Hex;
  readonly shine: Hex;
  readonly shown: () => number;
}) =>
  custom({
    size: [1, 0, 1],
    colour: shine,
    build: (workshop) => {
      const map = fadingOut();
      const light = aura(workshop, map, reach, shine);
      const object = new THREE.Group();
      object.add(
        light,
        workshop.solid(new THREE.SphereGeometry(radius, 24, 16), {
          colour,
          small: true,
        }),
      );
      return {
        object,
        frame: () => workshop.fade(light, shown()),
        dispose: () => map.dispose(),
      };
    },
  });

const HELD = { shades: false, hazed: false } as const;
const sunny = ({ heart, body, edge }: typeof SUN) =>
  painted((pen) => {
    const ball = pen.createRadialGradient(108, 100, 0, 128, 128, 128);
    ball.addColorStop(0, heart);
    ball.addColorStop(0.5, body);
    ball.addColorStop(1, edge);
    pen.fillStyle = ball;
  }, 256);

export const sun = (at: Place) =>
  custom({
    size: [1, 0, 1],
    build: ({ solid, fade }) => {
      const maps = [fadingOut(), sunny(SUN)] as const;
      const light = solid(new THREE.PlaneGeometry(9, 9).translate(0, 0, -1), {
        ...HELD,
        colour: SUN.shine,
        print: { as: 'ink', map: maps[0] },
      });
      fade(light, 0.95);
      const object = new THREE.Group();
      object.add(
        light,
        solid(new THREE.CircleGeometry(1, 96), {
          ...HELD,
          print: { as: 'page', map: maps[1] },
        }),
      );
      hang(object, at);
      return {
        object,
        dispose: () => {
          for (const map of maps) map.dispose();
        },
      };
    },
  });

export const moon = (at: Place, marks: THREE.BufferGeometry) =>
  custom({
    size: [1, 0, 1],
    build: ({ solid, fade }) => {
      const maps = [
        fadingOut(),
        shaded('#ffffff', '#dcdad5'),
        shaded('#d3d1cd', '#d3d1cd'),
      ] as const;
      const light = solid(new THREE.PlaneGeometry(8, 8), {
        ...HELD,
        colour: COLOURS.moonlight,
        print: { as: 'ink', map: maps[0] },
      });
      fade(light, 0.42);
      const page = (shape: THREE.BufferGeometry, map: THREE.Texture) =>
        solid(shape, { ...HELD, print: { as: 'page', map } });
      const object = new THREE.Group();
      object.add(
        light,
        page(new THREE.SphereGeometry(1, 48, 32), maps[1]),
        page(marks, maps[2]),
      );
      hang(object, at);
      return {
        object,
        dispose: () => {
          for (const map of maps) map.dispose();
        },
      };
    },
  });
