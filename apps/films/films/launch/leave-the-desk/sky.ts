import * as THREE from 'three';
import { model } from '../kit.ts';

/** Colour high up in the sky, which fades out towards the land. */
export const highAir = (colour: `#${string}`, seen: (t: number) => number) =>
  model([1, 1, 1], (shop, group) => {
    const canvas = document.createElement('canvas');
    canvas.width = 4;
    canvas.height = 512;
    const pen = canvas.getContext('2d')!;
    const down = pen.createLinearGradient(0, 0, 0, 512);
    for (let i = 0; i <= 12; i += 1) {
      const u = i / 12;
      down.addColorStop(u, `rgba(255,255,255,${(1 - u) ** 1.6})`);
    }
    pen.fillStyle = down;
    pen.fillRect(0, 0, 4, 512);
    const sheet = shop.print(
      new THREE.PlaneGeometry(260, 18),
      { as: 'ink', map: new THREE.CanvasTexture(canvas) },
      colour,
    );
    sheet.position.set(0, 14.5, -66);
    sheet.renderOrder = -0.5;
    group.add(sheet);
    // And the same colour from there on up.
    const rest = shop.print(
      new THREE.PlaneGeometry(260, 40),
      { as: 'ink', map: new THREE.CanvasTexture(solid()) },
      colour,
    );
    rest.position.set(0, 43.5, -66);
    rest.renderOrder = -0.5;
    group.add(rest);
    return (t) => {
      for (const one of [sheet, rest]) {
        one.visible = seen(t) > 0.01;
        shop.fade(one, seen(t));
      }
    };
  });

const solid = () => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 2;
  const pen = canvas.getContext('2d')!;
  pen.fillStyle = '#fff';
  pen.fillRect(0, 0, 2, 2);
  return canvas;
};
