import * as THREE from 'three';
import type { Score } from '../../film/index.ts';
import type { Paint, Workshop } from '../../blocks/index.ts';
import { lightTheme, type Theme } from '../../theme/index.ts';
import { makeLight, type PaintMaterial, SOLID } from './light.ts';
import { makeRoom } from './room.ts';
import { HALOS } from './shader.ts';

const SHUTTER = 0.7 / 60;

export const makeStage = (
  score: Score,
  {
    canvas,
    width,
    height,
    theme = lightTheme,
  }: {
    readonly canvas: HTMLCanvasElement;
    readonly width: number;
    readonly height: number;
    readonly theme?: Theme;
  },
) => {
  const gl = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  gl.setSize(width, height, false);
  const light = makeLight();
  const room = makeRoom(gl, light, width, height, score);
  let worn = score.theme(theme);
  const wear = (next: Theme) => {
    worn = score.theme(next);
    if (!score.sideBySide) room.wear(worn);
  };
  wear(theme);

  const surface = (shape: THREE.BufferGeometry, paint?: Paint) =>
    new THREE.Mesh(shape, light.paint(paint));
  const workshop: Workshop = {
    gl,
    solid: (shape, paint) => {
      const mesh = surface(shape, paint);
      mesh.layers.enable(SOLID);
      return mesh;
    },
    fade: (print, seen) => {
      (print.material as PaintMaterial).uniforms.uSeen.value = seen;
    },
    print: (shape, print, colour) => surface(shape, { print, colour }),
  };

  const actors = score.blocks.map((placed) => {
    const built = placed.block.build(workshop, placed.own);
    const group = new THREE.Group();
    group.matrixAutoUpdate = false;
    group.add(built.object);
    room.scene.add(group);
    const paints: PaintMaterial[] = [];
    const prints: PaintMaterial[] = [];
    built.object.traverse((part) => {
      if (part instanceof THREE.Mesh)
        (part.layers.isEnabled(SOLID) ? paints : prints).push(
          part.material as PaintMaterial,
        );
    });
    const lamps = paints.filter(({ userData }) => userData.lamp);
    return { placed, built, group, lamps, paints, prints };
  });

  const sway = new THREE.Matrix4();
  const size3 = new THREE.Vector3();

  const place = (t: number) => {
    let halo = 0;
    light.room.uTime.value = t;
    if (score.daylight && !score.sideBySide) room.wear(score.daylight(t, worn));
    for (const spot of light.room.uHalo.value) spot.w = 0;
    for (const { placed, group, lamps, paints, prints } of actors) {
      const pose = placed.at(t);
      const tall = 1 - pose.flat;
      const wide = 1 / Math.sqrt(tall);
      group.visible = pose.scale > 0.001 && pose.seen > 0.001;
      for (const print of prints) print.uniforms.uShown.value = pose.seen;
      group.matrix
        .makeRotationY(THREE.MathUtils.degToRad(pose.turn))
        .scale(size3.set(wide, tall, wide).multiplyScalar(pose.scale))
        .premultiply(
          sway
            .makeShear(0, 0, pose.swayX, pose.swayZ, 0, 0)
            .setPosition(pose.x, pose.y, pose.z),
        );
      group.matrixWorldNeedsUpdate = true;
      const { colour, size } = placed.block;
      const shines = pose.glow * 0.8;
      for (const paint of paints) {
        const lamp = !lamps.length || paint.userData.lamp;
        paint.uniforms.uGlow.value =
          (lamp ? shines : 0) + (paint.userData.glow?.(t) ?? 0);
      }
      if (shines > 0 && !lamps.length && group.visible && halo < HALOS) {
        light.room.uHalo.value[halo]?.set(
          pose.x,
          pose.y + size[1] / 2,
          pose.z,
          shines * pose.scale * Math.max(...size) * 0.6,
        );
        light.halo(halo, colour ?? 'paper');
        halo += 1;
      }
    }
    return score.camera.track.at(t);
  };

  return {
    canvas,
    wear,
    draw: (t: number) => {
      for (const { built } of actors) built.frame?.(t);
      room.snap(place(t));
    },
    settle: async (t: number) => {
      for (const { built } of actors) built.frame?.(t);
      await Promise.all(actors.map(({ built }) => built.settle?.()));
    },
    drawFinished: (t: number, samples: number) =>
      room.average(samples, (i) =>
        place(Math.max(0, t + SHUTTER * ((i + 0.5) / samples - 0.5))),
      ),
    dispose: () => {
      for (const { built } of actors) built.dispose?.();
      room.dispose();
      gl.dispose();
    },
  };
};

export type Stage = ReturnType<typeof makeStage>;
