import * as THREE from 'three';
import type { Shot } from '../../camera/index.ts';
import type { Score } from '../../film/index.ts';
import type { Paint, Workshop } from '../../blocks/index.ts';
import { lightTheme, type Theme } from '../../theme/index.ts';
import { makeLight, INKED, type PaintMaterial, SMALL, SOLID } from './light.ts';
import { makeRoom } from './room.ts';
import { HALOS } from './shader.ts';

const SHUTTER = 0.7 / 60;
const JUMP = 0.4;

export const makeStage = (
  score: Score,
  {
    canvas,
    width,
    height,
    theme = lightTheme,
    live = false,
  }: {
    readonly canvas: HTMLCanvasElement;
    readonly width: number;
    readonly height: number;
    readonly theme?: Theme;
    readonly live?: boolean;
  },
) => {
  const gl = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    preserveDrawingBuffer: !live,
    powerPreference: 'high-performance',
  });
  gl.setSize(width, height, false);
  const light = makeLight();
  const room = makeRoom(
    gl,
    light,
    { width, height },
    { ...score, live: live && !score.sideBySide },
  );
  let worn = score.theme(theme);
  const wear = (next: Theme) => {
    worn = score.theme(next);
    if (!score.sideBySide) room.wear(worn);
  };
  wear(theme);

  const layered = <Made extends THREE.Mesh>(mesh: Made, paint?: Paint) => {
    if (paint?.small) mesh.layers.set(SMALL);
    else if (paint?.print?.as === 'ink') mesh.layers.set(INKED);
    else if (paint?.shades !== false) mesh.layers.enable(SOLID);
    return mesh;
  };
  const workshop: Workshop = {
    gl,
    solid: (shape, paint) =>
      layered(new THREE.Mesh(shape, light.paint(paint)), paint),
    many: (shape, count, paint) => {
      const mesh = new THREE.InstancedMesh(shape, light.paint(paint), count);
      mesh.frustumCulled = false;
      return layered(mesh, paint);
    },
    fade: (print, seen) => {
      (print.material as PaintMaterial).uniforms.uSeen.value = seen;
    },
    print: (shape, print, colour) => {
      const paint = { print, colour, shades: false };
      return layered(new THREE.Mesh(shape, light.paint(paint)), paint);
    },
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
        (part.material.uniforms.uPrint.value === 0 ? paints : prints).push(
          part.material as PaintMaterial,
        );
    });
    const lamps = paints.filter(({ userData }) => userData.lamp);
    return { placed, built, group, lamps, paints, prints };
  });

  let drawn = Number.POSITIVE_INFINITY;
  const sway = new THREE.Matrix4();
  const size3 = new THREE.Vector3();

  const place = (t: number) => {
    let halo = 0;
    light.room.uTime.value = t;
    if (score.daylight && !score.sideBySide) room.wear(score.daylight(t, worn));
    for (const spot of light.lights.uHalo.value) spot.w = 0;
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
        light.lights.uHalo.value[halo]?.set(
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
    gl,
    canvas,
    wear,
    draw: (t: number, look: (shot: Shot) => Shot = (shot) => shot) => {
      for (const { built } of actors) built.frame?.(t);
      room.snap(look(place(t)), Math.abs(t - drawn) > JUMP);
      drawn = t;
    },
    resize: (wide: number, tall: number) => {
      gl.setSize(wide, tall, false);
      room.resize(wide, tall);
    },
    where: room.where,
    settle: async (t: number) => {
      for (const { built } of actors) built.frame?.(t);
      await Promise.all([
        room.compile(),
        ...actors.map(({ built }) => built.settle?.()),
      ]);
    },
    drawFinished: (t: number, samples: number) =>
      room.average(samples, (i) =>
        place(Math.max(0, t + SHUTTER * ((i + 0.5) / samples - 0.5))),
      ),
    dispose: () => {
      for (const { built } of actors) built.dispose?.();
      room.dispose();
      light.dispose();
      gl.dispose();
    },
  };
};

export type Stage = ReturnType<typeof makeStage>;
