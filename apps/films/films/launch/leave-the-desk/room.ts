import * as THREE from 'three';
import { model } from '../kit.ts';
import type { Heap } from './land.ts';
import { brick, lump, post } from './shapes.ts';

/** Everything in this file is in metres, from the middle of the floor. */
export const ROOM = { x: 2.25, z: 1.9, high: 2.6 } as const;
/** The window behind the desk, and the open doors to the balcony before it. */
export const WINDOW = [-1.05, 0.86, 1.05, 2.3] as const;
export const DOORS = [-1.15, 0, 1.15, 2.2] as const;

/** The middle of the top of the desk. */
export const DESK = { x: 0, y: 0.74, z: -1.5 } as const;
export const LAMP = { x: -0.56, y: 0.42, z: -1.66 } as const;

const scaled = (shape: THREE.BufferGeometry, size: number) =>
  shape.scale(size, size, size);

const spun = (points: readonly (readonly [number, number])[], sides = 40) =>
  new THREE.LatheGeometry(
    points.map(([r, y]) => new THREE.Vector2(r, y)),
    sides,
  );

const desk = ({ put }: Heap) => {
  const { x, y, z } = DESK;
  put(brick([1.6, 0.035, 0.72], [x, y - 0.035, z], 0.012), '#a8693f');
  put(brick([1.5, 0.1, 0.62], [x, y - 0.135, z], 0.008), '#955a35');
  for (const side of [-0.42, 0.42]) {
    put(
      brick([0.5, 0.075, 0.02], [x + side, y - 0.125, z + 0.31], 0.006),
      '#a8693f',
    );
    put(lump(0.014, [x + side, y - 0.088, z + 0.33], 1), '#d9a95a');
  }
  for (const side of [-0.72, 0.72])
    for (const deep of [-0.28, 0.28])
      put(post(0.018, 0.028, y - 0.05, [x + side, 0, z + deep], 14), '#955a35');
};

/** The seat is 45 centimetres high. */
const chair = ({ put }: Heap) => {
  const at = [0.62, 0, -0.62] as const;
  const turn = 0.6;
  put(brick([0.44, 0.045, 0.42], [0, 0.38, 0], 0.02), '#3b7673', at, turn);
  put(brick([0.41, 0.04, 0.39], [0, 0.42, 0], 0.02), '#c9785a', at, turn);
  for (const x of [-0.19, 0.19]) {
    for (const z of [-0.18, 0.18])
      put(post(0.014, 0.02, 0.4, [x, 0, z], 10), '#955a35', at, turn);
    put(brick([0.028, 0.44, 0.028], [x, 0.4, 0.19], 0.01), '#955a35', at, turn);
  }
  put(brick([0.42, 0.16, 0.03], [0, 0.68, 0.2], 0.014), '#3b7673', at, turn);
};

/** A mug with a handle, seen from close by. */
const mug = ({ put: lay }: Heap, x: number, z: number) => {
  // Drawn large, and nine centimetres high in the room.
  const put = (
    shape: THREE.BufferGeometry,
    colour: `#${string}`,
    at: readonly [number, number, number],
    turn = 0,
  ) => lay(scaled(shape, 0.36), colour, at, turn);
  const at = [x, DESK.y, z] as const;
  put(
    spun([
      [0, 0],
      [0.105, 0],
      [0.12, 0.015],
      [0.125, 0.25],
      [0.118, 0.262],
      [0.108, 0.25],
      [0.104, 0.05],
      [0, 0.04],
    ]),
    '#e0b566',
    at,
  );
  put(
    new THREE.CircleGeometry(0.106, 32)
      .rotateX(-Math.PI / 2)
      .translate(0, 0.205, 0),
    '#5a3b28',
    at,
  );
  put(
    new THREE.TorusGeometry(0.07, 0.018, 12, 28, Math.PI)
      .rotateZ(-Math.PI / 2)
      .translate(0.12, 0.135, 0),
    '#e0b566',
    at,
    -0.5,
  );
  put(
    spun([
      [0, 0],
      [0.2, 0],
      [0.205, 0.012],
      [0, 0.014],
    ]),
    '#c9785a',
    [x, DESK.y, z],
  );
};

const books = ({ put }: Heap) => {
  // A small pile on the desk.
  let y: number = DESK.y;
  for (const [w, h, d, colour, turn] of [
    [0.26, 0.034, 0.19, '#2f6361', 0.12],
    [0.24, 0.026, 0.17, '#d9a7a0', -0.06],
    [0.21, 0.038, 0.15, '#c97b4c', 0.2],
  ] as const) {
    const at = [0.56, y, -1.52] as const;
    put(brick([w, h, d], [0, 0, 0], 0.005), colour, at, turn);
    put(
      brick([w - 0.012, h - 0.01, 0.006], [0.005, 0.005, d / 2 - 0.001], 0.002),
      '#f3e8d3',
      at,
      turn,
    );
    y += h;
  }
  // Shelves on the left wall and by the window, full of books.
  const colours = [
    '#c97b4c',
    '#2f6361',
    '#e0b566',
    '#d9a7a0',
    '#839a63',
    '#f0e4cc',
    '#8a4a38',
  ] as const;
  for (const [sy, z1, z2, seed] of [
    [1.3, -0.9, 1.1, 0],
    [1.75, -0.9, 1.1, 3],
  ] as const) {
    put(
      brick([0.26, 0.03, z2 - z1], [-2.1, sy, (z1 + z2) / 2], 0.015),
      '#a8693f',
    );
    let z = z1 + 0.05;
    for (let i = seed; z < z2 - 0.08; i += 1) {
      const thick = 0.028 + ((i * 37) % 5) * 0.007;
      const tall = 0.2 + ((i * 53) % 7) * 0.014;
      put(
        brick([0.17, tall, thick], [-2.1, sy + 0.03, z + thick / 2], 0.005),
        colours[(i * 3) % colours.length]!,
      );
      z += thick + 0.003;
      if (i % 13 === 9) z += 0.16;
    }
  }
};

const plants = ({ put }: Heap) => {
  const leafy = (
    at: readonly [number, number, number],
    size: number,
    count: number,
    colour: `#${string}`,
  ) => {
    put(
      spun([
        [0, 0],
        [0.13, 0],
        [0.17, 0.24],
        [0.185, 0.24],
        [0.185, 0.29],
        [0.16, 0.29],
        [0.15, 0.24],
        [0, 0.23],
      ]).scale(size, size, size),
      '#c9785a',
      at,
    );
    for (let i = 0; i < count; i += 1) {
      const a = i * 2.4;
      const out = 0.25 + 0.75 * (i / count);
      const leaf = new THREE.SphereGeometry(0.17 * size, 12, 8)
        .scale(0.42, 1.25, 0.12)
        .translate(0, 0.24 * size, 0)
        .rotateX(out * 1.05)
        .rotateY(a)
        .translate(0, (0.3 + 0.16 * (1 - out)) * size, 0);
      put(leaf, i % 3 ? colour : '#8aa06a', at);
    }
  };
  leafy([0.5, WINDOW[1], -1.94], 0.46, 22, '#5d7a5b');
  leafy([1.8, 0, -1.4], 1.3, 26, '#4f6f57');
  leafy([-2.08, 1.78, 0.95], 0.42, 14, '#6f8a5e');
};

/** Everything in the room that stands still. */
export const furnish = (pile: Heap) => {
  const { put } = pile;
  desk(pile);
  chair(pile);
  mug(pile, -0.33, -1.3);
  books(pile);
  plants(pile);
  // A rug, a picture, and a low chest on the right.
  put(brick([2.4, 0.014, 1.5], [0, 0.02, 0.4], 0.006), '#d3988d');
  put(brick([2.2, 0.016, 1.3], [0, 0.02, 0.4], 0.006), '#e9cdb4');
  put(brick([0.03, 0.7, 0.9], [2.2, 1.2, 0.2], 0.01), '#955a35');
  put(brick([0.03, 0.6, 0.8], [2.19, 1.25, 0.2], 0.008), '#f3e8d3');
  put(
    new THREE.CylinderGeometry(0.15, 0.15, 0.02, 32)
      .rotateZ(Math.PI / 2)
      .translate(2.172, 1.65, 0.3),
    '#d9853b',
  );
  put(brick([0.02, 0.17, 0.72], [2.174, 1.29, 0.2], 0.006), '#2f6361');
  put(brick([0.45, 0.7, 1.2], [2, 0.04, 0.5], 0.02), '#839a63');
  for (const z of [0.21, 0.79]) {
    put(brick([0.02, 0.56, 0.52], [1.77, 0.1, z], 0.008), '#93a974');
    put(lump(0.02, [1.75, 0.42, z + (z < 0.5 ? 0.18 : -0.18)], 1), '#d9a95a');
  }
  put(brick([0.2, 0.24, 0.2], [2, 0.74, 0.85], 0.03), '#f0e4cc');
  put(brick([0.2, 0.04, 0.28], [2, 0.74, 0.3], 0.006), '#c97b4c');
  put(brick([0.18, 0.035, 0.26], [2, 0.78, 0.3], 0.006), '#e0b566');
  // The foot and the arm of the lamp.
  const { x, z } = LAMP;
  put(post(0.09, 0.085, 0.02, [x, DESK.y, z], 32), '#2f6361');
  put(post(0.008, 0.008, LAMP.y - 0.04, [x, DESK.y + 0.015, z], 12), '#d9a95a');
};

/** The shade of the desk lamp, which shines from within. */
export const lampShade = (on: (t: number) => number) =>
  model([0.6, 0.45, 0.6], (shop, group) => {
    group.add(
      shop.solid(
        spun([
          [0.19, 0.4],
          [0.205, 0.4],
          [0.35, 0],
          [0.335, 0],
          [0.19, 0.39],
        ]),
        { colour: '#e9b98a', rough: 0.8, glow: (t) => on(t) * 0.75 },
      ),
      shop.solid(new THREE.SphereGeometry(0.08, 16, 12).translate(0, 0.14, 0), {
        colour: '#fff0cf',
        glow: (t) => on(t) * 1.2,
      }),
    );
    return undefined;
  });

/** A warm pool of light that a lamp throws on what is behind or under it. */
export const pool = (on: (t: number) => number) =>
  model([1, 1, 0.01], (shop, group) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const pen = canvas.getContext('2d')!;
    const round = pen.createRadialGradient(128, 128, 0, 128, 128, 128);
    for (let i = 0; i <= 10; i += 1)
      round.addColorStop(
        i / 10,
        `rgba(255,255,255,${0.6 * (1 - i / 10) ** 2})`,
      );
    pen.fillStyle = round;
    pen.fillRect(0, 0, 256, 256);
    const map = new THREE.CanvasTexture(canvas);
    const sheet = shop.print(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      { as: 'ink', map },
      '#ffbe78',
    );
    group.add(sheet);
    return (t) => {
      sheet.visible = on(t) > 0.01;
      shop.fade(sheet, on(t));
    };
  });

/** Light with nothing to see: what a lamp or a screen gives to things near it. */
export const lightOnly = (size: number, colour: `#${string}`) => {
  const block = model([size, 0.01, size], () => undefined);
  return { ...block, colour };
};

/** Lays a standing thing on its back. */
export const lying = (
  block: ReturnType<typeof model>,
): ReturnType<typeof model> => ({
  ...block,
  build: (shop, moves) => {
    const built = block.build(shop, moves);
    const object = new THREE.Group();
    built.object.rotation.x = -Math.PI / 2;
    built.object.position.y = 0.1;
    object.add(built.object);
    return {
      ...built,
      object,
      frame: (t) => built.frame?.(t),
      settle: async () => built.settle?.(),
    };
  },
});
