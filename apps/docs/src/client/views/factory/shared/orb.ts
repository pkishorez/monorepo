import { custom, type Hex } from '@kestack/film-toolkit';
import * as THREE from 'three';

type Workshop = Parameters<Parameters<typeof custom>[0]['build']>[0];

const painted = (paint: (pen: CanvasRenderingContext2D) => void) => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const pen = canvas.getContext('2d');
  if (pen) {
    paint(pen);
    pen.fillRect(0, 0, 256, 128);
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
const shaded = (top: Hex, bottom: Hex, gleam?: Hex) =>
  painted((pen) => {
    const down = pen.createLinearGradient(0, 16, 0, 112);
    down.addColorStop(0, top);
    down.addColorStop(1, bottom);
    pen.fillStyle = down;
    if (!gleam) return;
    pen.fillRect(0, 0, 128, 128);
    pen.scale(0.5, 1);
    const spot = pen.createRadialGradient(50, 40, 0, 50, 40, 46);
    spot.addColorStop(0, gleam);
    spot.addColorStop(0.18, `${gleam}cc`);
    spot.addColorStop(1, `${gleam}00`);
    pen.fillStyle = spot;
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

export const star = ({
  radius,
  reach,
  top,
  bottom,
  gleam,
  shine,
  shown,
  marks,
}: {
  readonly radius: number;
  readonly reach: number;
  readonly top: Hex;
  readonly bottom: Hex;
  readonly gleam?: Hex;
  readonly shine: Hex;
  readonly shown: number;
  readonly marks?: {
    readonly shape: THREE.BufferGeometry;
    readonly colour: Hex;
  };
}) =>
  custom({
    size: [1, 0, 1],
    build: (workshop) => {
      const maps = [fadingOut(), shaded(top, bottom, gleam)] as const;
      const light = aura(workshop, maps[0], reach, shine);
      workshop.fade(light, shown);
      const object = new THREE.Group();
      object.add(
        light,
        workshop.print(new THREE.SphereGeometry(radius, 48, 32), {
          as: 'page',
          map: maps[1],
        }),
      );
      const spots = marks && shaded(marks.colour, marks.colour);
      if (marks && spots)
        object.add(workshop.print(marks.shape, { as: 'page', map: spots }));
      return {
        object,
        dispose: () => {
          for (const map of maps) map.dispose();
          spots?.dispose();
        },
      };
    },
  });
