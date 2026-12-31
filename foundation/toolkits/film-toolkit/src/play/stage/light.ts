import * as THREE from 'three';
import type { Paint } from '../../blocks/index.ts';
import {
  type Colour,
  type Hex,
  lightTheme,
  type Theme,
} from '../../theme/index.ts';
import {
  depthFragmentShader,
  depthVertexShader,
  fragmentShader,
  HALOS,
  heavenFragmentShader,
  heavenVertexShader,
  LAMPS,
  vertexShader,
} from './shader.ts';

export const SOLID = 1;
export const SMALL = 2;
export const INKED = 3;

export const FINE = { looks: 24, taps: 56, glances: 5 };

export type PaintMaterial = THREE.ShaderMaterial & {
  readonly uniforms: {
    readonly uGlow: { value: number };
    readonly uSeen: { value: number };
    readonly uShown: { value: number };
  };
  readonly userData: {
    readonly lamp: boolean;
    readonly glow?: ((t: number) => number) | undefined;
  };
};

const vectors = () => Array.from({ length: LAMPS }, () => new THREE.Vector3());

type Name = Colour | Hex | 'ground';

const isHex = (name: Name): name is Hex => name.startsWith('#');

export const makeLight = () => {
  const blank = new THREE.DataTexture(
    new Uint8Array([255, 255, 255, 255]),
    1,
    1,
  );
  blank.needsUpdate = true;
  const lights = {
    uSky: new THREE.Uniform(
      Array.from({ length: LAMPS }, () => new THREE.Matrix4()),
    ),
    uFrom: new THREE.Uniform(vectors()),
    uTint: new THREE.Uniform(vectors()),
    uHalo: new THREE.Uniform(
      Array.from({ length: HALOS }, () => new THREE.Vector4()),
    ),
    uHaloColour: new THREE.Uniform(
      Array.from({ length: HALOS }, () => new THREE.Color()),
    ),
  };
  const shared = new THREE.UniformsGroup();
  shared.setName('Lights');
  for (const one of Object.values(lights)) shared.add(one);
  const room = {
    uPass: { value: 0 },
    uTile: { value: 0 },
    uShade: { value: blank as THREE.Texture },
    uDome: { value: blank as THREE.Texture },
    uLamp: { value: new THREE.Matrix4() },
    uReach: { value: 8 },
    uAcross: { value: new THREE.Vector3(1, 0, 1) },
    uToKey: { value: new THREE.Vector3(0, 1, 0) },
    uPool: { value: new THREE.Vector4(0, 0, 0, 12) },
    uKey: { value: new THREE.Vector3() },
    uBack: { value: new THREE.Color() },
    uFall: { value: 0 },
    uSkyGain: { value: 1 },
    uRim: { value: 0 },
    uSheen: { value: 0 },
    uWater: { value: 0 },
    uTime: { value: 0 },
    uHaze: { value: 0 },
    uUnit: { value: 1 },
    uLooks: { value: FINE.looks },
    uTaps: { value: FINE.taps },
    uGlances: { value: FINE.glances },
    uSpin: { value: 0 },
    uSoftens: { value: 0 },
    uSoft: { value: blank as THREE.Texture },
    uMirror: { value: blank as THREE.Texture },
    uMirrored: { value: new THREE.Matrix4() },
    uZenith: { value: new THREE.Color() },
    uSun: { value: new THREE.Vector4(0, 1, 0, 0) },
    uSunColour: { value: new THREE.Color() },
  };
  const fronts: number[] = [];
  let worn: Theme = lightTheme;
  const painted: {
    readonly colour: THREE.Color;
    readonly name: Name;
  }[] = [];
  const hexNow = (name: Name) =>
    name === 'ground'
      ? worn.ground
      : isHex(name)
        ? (worn.paints?.[name] ?? name)
        : worn.colours[name];
  const cover = (
    name: Name,
    { rough = 0.5, lamp, glow, print, hazed = true }: Paint,
  ) => {
    const ink = print?.as === 'ink';
    const colour = new THREE.Color(hexNow(name));
    painted.push({ colour, name });
    const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: ink,
      depthWrite: !ink,
      polygonOffset: print !== undefined,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      uniforms: {
        ...room,
        ...(hazed ? {} : { uHaze: { value: 0 } }),
        uColour: { value: colour },
        uRough: { value: rough },
        uGround: { value: name === 'ground' ? 1 : 0 },
        uGlow: { value: 0 },
        uSeen: { value: 1 },
        uShown: { value: 1 },
        uPrint: { value: print ? (ink ? 1 : 2) : 0 },
        uMap: { value: print?.map ?? blank },
      },
      userData: { lamp: lamp ?? false, glow },
    });
    material.uniformsGroups = [shared];
    return material as unknown as PaintMaterial;
  };
  const paint = ({ colour = 'clay', ...more }: Paint = {}) =>
    cover(colour, more);
  const halos: (Colour | Hex)[] = [];
  const wear = (theme: Theme) => {
    worn = theme;
    for (const { colour, name } of painted) colour.set(hexNow(name));
    room.uKey.value.set(...theme.key);
    room.uBack.value.set(theme.back);
    room.uFall.value = theme.fall;
    room.uSkyGain.value = theme.sky;
    lights.uFrom.value.forEach((from, i) =>
      lights.uTint.value[i]
        ?.set(...theme.tint)
        .multiplyScalar(
          0.044 *
            (1 +
              theme.front * Math.max(0, fronts[i] ?? 0) +
              0.3 * Math.max(0, -from.x)),
        ),
    );
    room.uRim.value = theme.rim;
    room.uSheen.value = theme.sheen;
    room.uWater.value = theme.water;
    room.uHaze.value = theme.haze;
    room.uZenith.value.set(theme.zenith ?? theme.back);
    const { turn = 0, up = 0, wide = 0, colour = theme.back } = theme.sun ?? {};
    const [a, h] = [turn, up].map(THREE.MathUtils.degToRad) as [number, number];
    room.uSun.value.set(
      Math.sin(a) * Math.cos(h),
      Math.sin(h),
      -Math.cos(a) * Math.cos(h),
      THREE.MathUtils.degToRad(wide / 2),
    );
    room.uSunColour.value.set(colour);
    halos.forEach((name, i) => lights.uHaloColour.value[i]?.set(hexNow(name)));
  };
  return {
    room,
    lights,
    paint,
    ground: () => cover('ground', { rough: 0.9 }),
    heavens: () =>
      new THREE.ShaderMaterial({
        vertexShader: heavenVertexShader,
        fragmentShader: heavenFragmentShader,
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: room,
      }),
    depth: () =>
      new THREE.ShaderMaterial({
        vertexShader: depthVertexShader,
        fragmentShader: depthFragmentShader,
        uniforms: { uLamp: room.uLamp },
      }),
    wear,
    fronts,
    halo: (i: number, name: Colour | Hex) => {
      halos[i] = name;
      lights.uHaloColour.value[i]?.set(hexNow(name));
    },
    blank,
    dispose: () => shared.dispose(),
  };
};

export type Light = ReturnType<typeof makeLight>;
