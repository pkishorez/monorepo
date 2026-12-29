import { type Hex, word } from '@kestack/film-toolkit';
import * as THREE from 'three';
import { plate } from '../heaven.ts';
import { clamp, model, type Shop, smooth } from '../kit.ts';
import { SERVERS } from './land.ts';
import { DESK, LAPTOP } from './view.ts';

/** One white dot, for flat things that need only a colour. */
export const flat = (shop: Shop, shape: THREE.BufferGeometry, colour: Hex) => {
  const map = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  map.needsUpdate = true;
  return shop.print(shape, { as: 'ink', map }, colour);
};

type Draw = (pen: CanvasRenderingContext2D, wide: number, high: number) => void;

/** A picture painted once. */
const painted = (wide: number, high: number, draw: Draw) => {
  const canvas = document.createElement('canvas');
  canvas.width = wide;
  canvas.height = high;
  draw(canvas.getContext('2d')!, wide, high);
  const map = new THREE.CanvasTexture(canvas);
  map.anisotropy = 16;
  return map;
};

const folder = (shop: Shop, name: string, colour: Hex) => {
  const group = new THREE.Group();
  const tab = flat(shop, plate(0.34, 0.2, 0.05), colour);
  tab.position.set(-0.17, 0.28, 0);
  const back = flat(shop, plate(0.74, 0.54, 0.06), colour);
  const front = flat(shop, plate(0.74, 0.43, 0.06), '#f0cf8d');
  front.position.set(0, -0.055, 0.004);
  const label = word(shop, name, {
    tall: 0.24,
    colour: '#fbf3df',
    strong: true,
  });
  label.position.set(0, -0.42, 0.004);
  [tab, back, front, label].forEach((part, i) => {
    part.renderOrder = 3 + i;
    part.scale.setScalar(0.86);
    part.position.multiplyScalar(0.86);
    group.add(part);
  });
  return group;
};

/** The window of a program: its bar, and what is in it. */
const program = (shop: Shop, [w, h]: readonly [number, number], draw: Draw) => {
  const map = painted(w * 260, h * 260, (pen, wide, high) => {
    pen.fillStyle = '#fbf6ea';
    pen.fillRect(0, 0, wide, high);
    pen.fillStyle = '#e9dfca';
    pen.fillRect(0, 0, wide, 44);
    pen.fillStyle = '#c9bda3';
    for (const x of [24, 48, 72]) pen.fillRect(x - 7, 15, 14, 14);
    pen.translate(0, 44);
    draw(pen, wide, high - 44);
  });
  return shop.print(plate(w, h, 0.09), { as: 'page', map });
};

const letter: Draw = (pen, wide) => {
  pen.fillStyle = '#2b6462';
  pen.fillRect(50, 44, wide * 0.42, 26);
  pen.fillStyle = '#b9b1a0';
  [0.8, 0.74, 0.82, 0.5, 0.78, 0.8, 0.36].forEach((share, i) =>
    pen.fillRect(50, 104 + i * 34, wide * share, 11),
  );
};

const photo: Draw = (pen, wide, high) => {
  const sky = pen.createLinearGradient(0, 0, 0, high);
  sky.addColorStop(0, '#f0c89a');
  sky.addColorStop(1, '#f6e6c6');
  pen.fillStyle = sky;
  pen.fillRect(0, 0, wide, high);
  pen.fillStyle = '#d9823f';
  pen.beginPath();
  pen.arc(wide * 0.68, high * 0.42, 34, 0, 7);
  pen.fill();
  for (const [y, colour, wave] of [
    [0.62, '#8a9a72', 0],
    [0.78, '#4d7155', 2],
  ] as const) {
    pen.fillStyle = colour;
    pen.beginPath();
    pen.moveTo(0, high);
    for (let x = 0; x <= wide; x += 8)
      pen.lineTo(x, high * y + Math.sin((x / wide) * 5 + wave) * 26);
    pen.lineTo(wide, high);
    pen.fill();
  }
};

const table: Draw = (pen, wide) => {
  for (let row = 0; row < 6; row += 1)
    for (let i = 0; i < 4; i += 1) {
      pen.fillStyle = row === 0 ? '#c98f78' : i === 0 ? '#d9cfb9' : '#ebe3d2';
      pen.fillRect(
        34 + (i * (wide - 60)) / 4,
        34 + row * 44,
        (wide - 60) / 4 - 10,
        32,
      );
    }
};

export interface Files {
  /** When the files and the programs show on the screen. */
  readonly files: number;
  readonly programs: number;
  /** The programs leave first, then the files; and when each kind comes home. */
  readonly programsLeave: number;
  readonly filesLeave: number;
  readonly back: number;
  /** Then the screen is used for something else. */
  readonly gone: number;
}

const SCREEN = new THREE.Matrix4()
  .makeTranslation(0, 0.12, -2.05)
  .multiply(new THREE.Matrix4().makeRotationX(-0.2))
  .multiply(new THREE.Matrix4().makeTranslation(0, 2.025, 0.07));
/** The way out: over the lid, through the window, and to the servers. */
const FAR = new THREE.Vector3(
  SERVERS.x + 3 - DESK.x,
  SERVERS.y + 2 - DESK.y,
  SERVERS.z + 4 - DESK.z,
)
  .applyAxisAngle(new THREE.Vector3(0, 1, 0), (-DESK.turn * Math.PI) / 180)
  .divideScalar(LAPTOP);
const LONG = 5;

/** What is on the laptop, in the laptop's own measures. It leaves, one by one, and comes home. */
export const files = (when: Files) =>
  model([6, 4, 0.1], (shop, group) => {
    const all: {
      thing: THREE.Object3D;
      u: number;
      v: number;
      shows: number;
      leaves: number;
      back: number;
    }[] = [];
    const put = (
      thing: THREE.Object3D,
      u: number,
      v: number,
      i: number,
      kind: 'files' | 'programs',
    ) => {
      group.add(thing);
      const leaves = kind === 'files' ? when.filesLeave : when.programsLeave;
      all.push({
        thing,
        u,
        v,
        shows: when[kind] + i * 0.13,
        leaves: leaves + i * 0.34,
        back: when.back + (kind === 'files' ? i * 0.12 : 0.2 + i * 0.12),
      });
    };
    ['Photos', 'Letters', 'Music', 'Taxes'].forEach((name, i) =>
      put(folder(shop, name, '#d6a046'), -2.45, 1.3 - i * 0.87, i, 'files'),
    );
    put(program(shop, [1.95, 1.5], letter), -0.75, 0.72, 0, 'programs');
    put(program(shop, [2.1, 1.35], photo), 1.62, 0.85, 1, 'programs');
    put(program(shop, [2, 1.3], table), 0.55, -0.86, 2, 'programs');
    const spot = new THREE.Vector3();
    const over = new THREE.Vector3();
    const facing = new THREE.Quaternion().setFromRotationMatrix(SCREEN);
    const upright = new THREE.Quaternion();
    return (t) => {
      all.forEach(({ thing, u, v, shows, leaves, back }, i) => {
        // From 0, on the screen, to 1, far away.
        const away = clamp((t - leaves) / LONG) * (1 - clamp((t - back) / 2.3));
        const size =
          smooth((t - shows) / 0.45) * (1 - smooth((t - when.gone) / 0.4));
        thing.visible = size > 0.001 && away < 1;
        if (!thing.visible) return;
        const lift = smooth(away / 0.34);
        const far = clamp((away - 0.16) / 0.84);
        spot.set(u, v, i * 0.004).applyMatrix4(SCREEN);
        over.set(1.2 + u * 0.5, 5.1 + v * 0.25, -3.4);
        spot.lerp(over, lift);
        spot.addScaledVector(
          FAR,
          (Math.exp(7 * far * far) - 1) / (Math.exp(7) - 1),
        );
        thing.position.copy(spot);
        thing.quaternion.copy(facing).slerp(upright, lift);
        thing.scale.setScalar(
          size * (0.86 + 0.14 * size) * (1 - 0.3 * lift + 14 * far ** 3),
        );
      });
    };
  });
