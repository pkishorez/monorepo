import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import type { Shot } from '../../camera/index.ts';
import type { Score } from '../../film/index.ts';
import { clamp } from '../../time/index.ts';
import { darkTheme, lightTheme, type Theme } from '../../theme/index.ts';
import { FINE, INKED, type Light, SMALL, SOLID } from './light.ts';
import { calmShader, LAMPS, SOFTLY } from './shader.ts';

const STUDIO = {
  toKey: new THREE.Vector3(-0.66, 1, 0.42).normalize(),
  across: new THREE.Vector3(1, 0, 1),
} as const;
const WALL = {
  toKey: new THREE.Vector3(-0.42, 0.75, 0.9).normalize(),
  across: new THREE.Vector3(1, 1, 0),
} as const;
const TILE = 400;

type Shift = readonly [number, number, number, number];

const MIRRORS = 4;

const MANY = 12;
const SHARED = { looks: 24, taps: 14, glances: 2 };
const LIVE = { looks: 8, taps: 8, glances: 1 };
const FAINT = { looks: 6, taps: 4, glances: 1 };

const STILL: Shift = [0, 0, 0, 0];

const halton = (index: number, base: number) => {
  let share = 1;
  let sum = 0;
  for (let n = index + 1; n > 0; n = Math.floor(n / base)) {
    share /= base;
    sum += share * (n % base);
  }
  return sum;
};

const shoulder = (x: number) =>
  x > 0.72 ? 1 - Math.exp(-(x - 0.72) / 0.28) * 0.28 : x;

const QUAD = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

export const makeRoom = (
  gl: THREE.WebGLRenderer,
  {
    room,
    lights,
    ground: floor,
    heavens,
    depth,
    wear: dress,
    blank,
    fronts,
  }: Light,
  first: { readonly width: number; readonly height: number },
  {
    sideBySide,
    onWall,
    live = false,
  }: Pick<Score, 'sideBySide' | 'onWall'> & { readonly live?: boolean },
) => {
  let { width, height } = first;
  const care = (much: typeof FINE) => {
    room.uLooks.value = much.looks;
    room.uTaps.value = much.taps;
    room.uGlances.value = much.glances;
  };
  const usual = live ? LIVE : FINE;
  care(usual);
  const { across } = onWall ? WALL : STUDIO;
  const toKey = (onWall ? WALL : STUDIO).toKey.clone();
  const wear = (theme: Theme) => {
    dress(theme);
    if (!theme.lamp) return;
    toKey.setFromSphericalCoords(
      1,
      THREE.MathUtils.degToRad(90 - theme.lamp.up),
      THREE.MathUtils.degToRad(theme.lamp.turn),
    );
    room.uToKey.value.copy(toKey);
  };
  let half = sideBySide ? width / 2 : width;
  const scene = new THREE.Scene();
  const eye = new THREE.PerspectiveCamera(18, half / height);
  const lamp = new THREE.OrthographicCamera();
  lamp.layers.set(SOLID);
  const ground = new THREE.Mesh(
    onWall
      ? new THREE.PlaneGeometry(4000, 4000)
      : new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2),
    floor(),
  );
  ground.renderOrder = 1;
  scene.add(ground);
  const heaven = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), heavens());
  heaven.renderOrder = -1;
  heaven.frustumCulled = false;
  scene.add(heaven);
  const [mirrorShare, mirrorSamples] = live ? [3, 0] : [2, 4];
  const mirror = new THREE.WebGLRenderTarget(
    half / mirrorShare,
    height / mirrorShare,
    { type: THREE.HalfFloatType, samples: mirrorSamples },
  );
  const below = new THREE.PerspectiveCamera();
  below.up.set(0, -1, 0);
  below.layers.enable(INKED);
  if (!live) below.layers.enable(SMALL);
  const deep = depth();
  const softTarget = (depthBuffer: boolean) =>
    new THREE.WebGLRenderTarget(half / 2, height / 2, {
      type: THREE.FloatType,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer,
    });
  const rough = softTarget(true);
  const soft = softTarget(false);
  const calm = new FullScreenQuad(
    new THREE.ShaderMaterial({
      uniforms: { uSoft: { value: rough.texture } },
      vertexShader: QUAD,
      fragmentShader: calmShader,
      depthTest: false,
      depthWrite: false,
    }),
  );

  const square = (
    size: number,
    type: THREE.TextureDataType,
    format: THREE.PixelFormat,
  ) =>
    new THREE.WebGLRenderTarget(size, size, {
      type,
      format,
      minFilter: THREE.LinearFilter,
    });
  const shade = square(2048, THREE.FloatType, THREE.RedFormat);
  const dome = square(TILE * 4, THREE.HalfFloatType, THREE.RGBAFormat);
  room.uToKey.value.copy(toKey);
  room.uAcross.value.copy(across);
  const sky = Array.from({ length: LAMPS }, (_, i) => {
    const y = 0.1 + 0.88 * ((i + 0.5) / LAMPS);
    const r = Math.sqrt(1 - y * y);
    const from = new THREE.Vector3(
      Math.cos(i * 2.399963) * r,
      y,
      Math.sin(i * 2.399963) * r,
    );
    fronts[i] = from.z;
    if (onWall) from.set(from.x, from.z, from.y);
    lights.uFrom.value[i]?.copy(from);
    const camera = new THREE.OrthographicCamera();
    camera.layers.set(SOLID);
    return { camera, from };
  });

  const aside = new THREE.Vector3();
  const aim = (shot: Shot, [shiftX, shiftY, lensX, lensY]: Shift) => {
    const turn = THREE.MathUtils.degToRad(shot.turn);
    const tilt = THREE.MathUtils.degToRad(shot.tilt);
    const away =
      shot.wide /
      eye.aspect /
      2 /
      Math.tan(THREE.MathUtils.degToRad(shot.lens) / 2);
    eye.fov = shot.lens;
    eye.near = away * 0.02;
    eye.far = Math.max(away * 20, 200);
    eye.position.set(
      shot.x + away * Math.cos(tilt) * Math.sin(turn),
      shot.y + away * Math.sin(tilt),
      shot.z + away * Math.cos(tilt) * Math.cos(turn),
    );
    eye.lookAt(shot.x, shot.y, shot.z);
    eye.updateProjectionMatrix();
    const lens = eye.projectionMatrix.elements;
    const sharp = away - shot.focus;
    const [offX, offY] = [lensX * shot.blur, lensY * shot.blur];
    eye.position
      .add(aside.set(offX, 0, 0).applyQuaternion(eye.quaternion))
      .add(aside.set(0, offY, 0).applyQuaternion(eye.quaternion));
    lens[8] =
      (lens[8] ?? 0) - (shiftX * 2) / half - ((lens[0] ?? 0) * offX) / sharp;
    lens[9] =
      (lens[9] ?? 0) - (shiftY * 2) / height - ((lens[5] ?? 0) * offY) / sharp;
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    eye.updateMatrixWorld();
  };

  const point = (
    camera: THREE.OrthographicCamera,
    from: THREE.Vector3,
    at: THREE.Vector3,
    reach: number,
    sum: THREE.Matrix4,
  ) => {
    Object.assign(camera, {
      left: -reach,
      right: reach,
      top: reach,
      bottom: -reach,
      near: 1,
      far: 120,
    });
    camera.position.copy(at).addScaledVector(from, 60);
    camera.lookAt(at);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    sum
      .copy(camera.matrixWorldInverse)
      .premultiply(
        new THREE.Matrix4()
          .makeTranslation(0, 0, -60)
          .multiply(new THREE.Matrix4().makeScale(1 / reach, 1 / reach, -1)),
      );
  };

  const reflect = (shot: Shot) => {
    below.position.copy(eye.position).setY(-eye.position.y);
    below.lookAt(shot.x, -shot.y, shot.z);
    below.updateMatrixWorld();
    below.projectionMatrix.copy(eye.projectionMatrix);
    below.projectionMatrixInverse.copy(eye.projectionMatrixInverse);
    room.uMirrored.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(below.projectionMatrix)
      .multiply(below.matrixWorldInverse);
    room.uMirror.value = blank;
    room.uPass.value = 3;
    ground.visible = false;
    if (live) care(FAINT);
    gl.setRenderTarget(mirror);
    gl.setClearColor(room.uBack.value, 1);
    gl.render(scene, below);
    ground.visible = true;
    if (live) care(LIVE);
    room.uMirror.value = mirror.texture;
    room.uPass.value = 0;
  };

  const FAR = new THREE.Color(99, 99, 99);
  const NOTHING = new THREE.Color(0, 0, 0);

  let nextTile = 0;
  let isShadeNext = true;
  const throwShade = (
    at: THREE.Vector3,
    reach: number,
    seen: number,
    { shaded, tiles }: { readonly shaded: boolean; readonly tiles: number },
  ) => {
    room.uReach.value = reach;
    room.uPool.value.set(
      at.x,
      at.y,
      at.z,
      Math.max(9 * room.uUnit.value, seen * 0.9),
    );
    room.uShade.value = blank;
    room.uDome.value = blank;
    if (shaded) {
      point(lamp, toKey, at, reach, room.uLamp.value);
      gl.setClearColor(FAR, 1);
      gl.setRenderTarget(shade);
      scene.overrideMaterial = deep;
      gl.render(scene, lamp);
      scene.overrideMaterial = null;
    }
    room.uPass.value = 2;
    gl.setClearColor(NOTHING, 99);
    dome.scissorTest = true;
    for (let n = 0; n < tiles; n += 1) {
      const i = (nextTile + n * 5) % LAMPS;
      const lit = sky[i];
      const sum = lights.uSky.value[i];
      if (!lit || !sum) continue;
      point(lit.camera, lit.from, at, reach, sum);
      room.uTile.value = i;
      dome.viewport.set((i % 4) * TILE, Math.floor(i / 4) * TILE, TILE, TILE);
      dome.scissor.copy(dome.viewport);
      gl.setRenderTarget(dome);
      gl.render(scene, lit.camera);
    }
    nextTile = (nextTile + tiles * 5) % LAMPS;
  };

  const exposePart = (
    shot: Shot,
    into: THREE.WebGLRenderTarget | null,
    shift: Shift,
    left: number,
    fresh: boolean,
    mirrored = true,
    inTurns = false,
  ) => {
    const seen = shot.wide * Math.max(1, 1 / eye.aspect);
    const at = onWall
      ? new THREE.Vector3(shot.x, shot.y, 0)
      : new THREE.Vector3(
          shot.x,
          THREE.MathUtils.lerp(1.4, shot.y, clamp((5 - seen) / 2)),
          shot.z,
        );
    const unit = Math.min(1, seen / 5);
    room.uUnit.value = unit;
    const reach = THREE.MathUtils.clamp(seen * 0.66, 5 * unit, 48);
    aim(shot, shift);
    scene.updateMatrixWorld();
    scene.matrixWorldAutoUpdate = false;
    if (fresh)
      throwShade(at, reach, seen, {
        shaded: !inTurns || isShadeNext,
        tiles: !inTurns ? LAMPS : isShadeNext ? 0 : 1,
      });
    isShadeNext = !inTurns || !isShadeNext;
    room.uPass.value = 0;
    room.uShade.value = shade.texture;
    room.uDome.value = dome.texture;
    if (room.uWater.value > 0 && mirrored) reflect(shot);
    if (room.uWater.value > 0) room.uMirror.value = mirror.texture;
    eye.layers.set(0);
    if (live) {
      room.uSoft.value = blank;
      room.uPass.value = SOFTLY;
      gl.setRenderTarget(rough);
      gl.setClearColor(NOTHING, 1);
      gl.render(scene, eye);
      gl.setRenderTarget(soft);
      calm.render(gl);
      room.uSoft.value = soft.texture;
      room.uSoftens.value = 1;
    }
    const [r = 0, g = 0, b = 0] = room.uBack.value.toArray().map(shoulder);
    if (into) {
      into.viewport.set(left, 0, half, height);
      into.scissor.copy(into.viewport);
      into.scissorTest = true;
    } else {
      gl.setViewport(left, 0, half, height);
      gl.setScissor(left, 0, half, height);
      gl.setScissorTest(true);
    }
    gl.setRenderTarget(into);
    gl.setClearColor(new THREE.Color(r, g, b), 1);
    room.uPass.value = 0;
    eye.layers.enable(SMALL);
    eye.layers.enable(INKED);
    gl.render(scene, eye);
    room.uSoftens.value = 0;
    gl.setScissorTest(false);
    gl.setViewport(0, 0, width, height);
    scene.matrixWorldAutoUpdate = true;
  };

  const expose = (
    shot: Shot,
    into: THREE.WebGLRenderTarget | null,
    shift: Shift,
    fresh = true,
    mirrored = true,
  ) => {
    if (!sideBySide) return exposePart(shot, into, shift, 0, fresh, mirrored);
    wear(lightTheme);
    exposePart(shot, into, shift, 0, true);
    wear(darkTheme);
    exposePart(shot, into, shift, half, true);
  };

  const moment = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    samples: 4,
  });
  const sum = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.FloatType,
    depthBuffer: false,
  });
  const quad = (map: THREE.Texture, extra: string) =>
    new THREE.ShaderMaterial({
      uniforms: { uMap: { value: map }, uShare: { value: 1 } },
      vertexShader: QUAD,
      fragmentShader: `varying vec2 vUv; uniform sampler2D uMap; uniform float uShare;
void main() { gl_FragColor = vec4(texture2D(uMap, vUv).rgb * uShare, uShare); ${extra} }`,
      depthTest: false,
      depthWrite: false,
    });
  const share = quad(moment.texture, '');
  Object.assign(share, {
    transparent: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
  });
  const add = new FullScreenQuad(share);
  const develop = new FullScreenQuad(
    quad(sum.texture, '\n#include <colorspace_fragment>\n'),
  );

  return {
    scene,
    wear,
    compile: async () => {
      gl.setRenderTarget(shade);
      await gl.compileAsync(scene, eye);
      gl.setRenderTarget(null);
      await gl.compileAsync(scene, eye);
    },
    snap: (shot: Shot, jumped: boolean) =>
      live && !jumped
        ? exposePart(shot, null, STILL, 0, true, true, true)
        : expose(shot, null, STILL),
    where: ([x, y, z]: readonly [number, number, number]) => {
      aside.set(x, y, z).project(eye);
      return [(aside.x + 1) / 2, (1 - aside.y) / 2] as const;
    },
    resize: (wide: number, tall: number) => {
      [width, height] = [wide, tall];
      half = sideBySide ? width / 2 : width;
      eye.aspect = half / height;
      mirror.setSize(half / mirrorShare, height / mirrorShare);
      rough.setSize(half / 2, height / 2);
      soft.setSize(half / 2, height / 2);
      moment.setSize(width, height);
      sum.setSize(width, height);
    },
    average: (samples: number, moments: (index: number) => Shot) => {
      const many = samples >= MANY;
      care(many ? SHARED : FINE);
      const smooth = many ? 0 : 4;
      if (moment.samples !== smooth) {
        moment.dispose();
        moment.samples = smooth;
      }
      gl.setRenderTarget(sum);
      gl.setClearColor(NOTHING, 0);
      gl.clear();
      for (let i = 0; i < samples; i += 1) {
        room.uSpin.value = many ? i : 0;
        const out = Math.sqrt((i + 0.5) / samples);
        const around = i * 2.399963;
        expose(
          moments(i),
          moment,
          [
            halton(i, 2) - 0.5,
            halton(i, 3) - 0.5,
            Math.cos(around) * out,
            Math.sin(around) * out,
          ],
          i === 0,
          i % Math.ceil(samples / MIRRORS) === 0,
        );
        share.uniforms['uShare']!.value = 1 / samples;
        gl.autoClear = false;
        gl.setRenderTarget(sum);
        add.render(gl);
        gl.autoClear = true;
      }
      gl.setRenderTarget(null);
      develop.render(gl);
      care(usual);
      room.uSpin.value = 0;
    },
    dispose: () => {
      for (const target of [shade, dome, mirror, rough, soft, moment, sum])
        target.dispose();
      deep.dispose();
      calm.dispose();
      add.dispose();
      develop.dispose();
    },
  };
};
