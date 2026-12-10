import { useMemo } from 'react';
import {
  Bloom,
  ParticleMorph,
  THREE,
  World,
  forms,
  usePointer,
  useFrame,
  useWorld,
  type Form,
} from '@slides/kit';

/** Deploys per month, January to December (an illustrative team). */
export const months = [
  148, 172, 190, 205, 231, 214, 189, 262, 288, 301, 334, 313,
];

/** Lead time falling across the year: a glowing ribbon that drops from left to right. */
const leadTime = (): Form =>
  forms.points((_, __, random) => {
    const along = random();
    const x = (along - 0.5) * 14;
    const fall =
      4.2 * Math.exp(-along * 3.2) + 0.25 + Math.sin(along * 22) * 0.12;
    const width = (random() - 0.5) * 0.12;
    // Most particles on the line, a few dropping to the floor as a curtain under it.
    const curtain = random() < 0.35;
    const y = curtain ? random() * fall : fall + width;
    return [
      x,
      y,
      (random() - 0.5) * (curtain ? 0.05 : 0.2),
      curtain ? 0.15 : 1 - along * 0.6,
    ];
  }, 41);

/** A donut chart lying in space: four teams, a gap between each. */
export const teams = [0.38, 0.27, 0.21, 0.14];
const donut = (): Form =>
  forms.points((_, __, random) => {
    const pick = random();
    let team = 0;
    let start = 0;
    while (team < teams.length - 1 && pick > start + teams[team]!) {
      start += teams[team]!;
      team += 1;
    }
    const share = teams[team]!;
    const turn = start + 0.008 + random() * (share - 0.016);
    const angle = turn * Math.PI * 2 - Math.PI / 2;
    const reach = 3 + (random() - 0.5) * 1.1;
    return [
      Math.cos(angle) * reach,
      Math.sin(angle) * reach + 2.6,
      (random() - 0.5) * 0.5,
      team / (teams.length - 1),
    ];
  }, 42);

export const shapes = {
  skyline: forms.bars(
    Array.from(
      { length: 28 },
      (_, index) =>
        0.15 +
        Math.abs(Math.sin(index * 1.7)) *
          0.85 *
          (1 - Math.abs(index - 13.5) / 16),
    ),
    { width: 26, height: 3.4, depth: 1.2, fill: 0.7 },
  ),
  total: forms.moved(
    forms.text('2,847', {
      font: '900 260px "Orbitron"',
      width: 11,
      depth: 0.6,
    }),
    [0, 2.2, 0],
  ),
  bars: forms.bars(
    months.map((value) => value / 340),
    { width: 12, height: 5, depth: 0.7, fill: 0.62 },
  ),
  lead: leadTime(),
  donut: donut(),
  peaks: forms.grid({ width: 22, depth: 14, wave: 1.1, lines: true }),
  rollback: forms.moved(
    forms.text('90s', { font: '900 300px "Orbitron"', width: 7, depth: 0.6 }),
    [0, 2.4, 0],
  ),
  ship: forms.moved(
    forms.text('SHIP\nSMALL', {
      font: '900 240px "Orbitron"',
      width: 9,
      depth: 0.5,
      lineHeight: 1,
    }),
    [0, 3.4, 0],
  ),
};

const floorVertex = /* glsl */ `
varying vec3 vWorld;
void main() {
  vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}`;

const floorFragment = /* glsl */ `
uniform float uTravel;
uniform vec3 uPointer;
uniform vec3 uLine;
uniform vec3 uHot;
varying vec3 vWorld;
float gridLine(float value, float width) {
  float f = abs(fract(value) - 0.5);
  float w = fwidth(value) * width;
  return 1.0 - smoothstep(0.0, w, 0.5 - f);
}
void main() {
  vec2 cell = vec2(vWorld.x, vWorld.z + uTravel) / 1.6;
  float line = max(gridLine(cell.x, 1.4), gridLine(cell.y, 1.4));
  float far = smoothstep(90.0, 8.0, length(vWorld.xz));
  float torch = exp(-pow(distance(vWorld.xz, uPointer.xz) / 3.2, 2.0));
  vec3 col = uLine * line * (0.4 + torch * 2.0) * far;
  col += uHot * torch * 0.16;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const caster = new THREE.Raycaster();

/** The endless neon floor. It scrolls toward us as the deck moves on, and the pointer is a torch on it. */
function Floor() {
  const world = useWorld();
  const pointer = usePointer(0.3);
  const uniforms = useMemo(
    () => ({
      uTravel: { value: 0 },
      uPointer: { value: new THREE.Vector3(0, 0, -6) },
      uLine: { value: new THREE.Color('#ff2fb4') },
      uHot: { value: new THREE.Color('#35e9ff') },
    }),
    [],
  );
  const hit = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera }) => {
    uniforms.uTravel.value = world.story * 14;
    caster.setFromCamera(pointer, camera);
    if (
      caster.ray.intersectPlane(plane, hit) &&
      hit.distanceTo(camera.position) < 60
    )
      uniforms.uPointer.value.lerp(hit, 0.25);
  });
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, -30]}>
      <planeGeometry args={[220, 200]} />
      <shaderMaterial
        vertexShader={floorVertex}
        fragmentShader={floorFragment}
        uniforms={uniforms}
      />
    </mesh>
  );
}

const sunFragment = /* glsl */ `
varying vec2 vUv;
void main() {
  vec2 p = vUv - 0.5;
  float r = length(p);
  if (r > 0.5) discard;
  vec3 top = vec3(1.0, 0.55, 0.12);
  vec3 bottom = vec3(0.9, 0.05, 0.45);
  vec3 col = mix(bottom, top, vUv.y);
  // The classic cut bands across the lower half, wider toward the horizon.
  float gap = max(0.0, 0.8 - vUv.y) * 0.9;
  float keep = step(gap, fract(vUv.y * 12.0));
  gl_FragColor = vec4(col * 0.32, keep);
  #include <colorspace_fragment>
}`;

/** A striped sun low on the horizon. */
function Sun() {
  return (
    <mesh position={[0, 7, -125]}>
      <planeGeometry args={[46, 46]} />
      <shaderMaterial
        vertexShader={
          /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
        }
        fragmentShader={sunFragment}
        transparent
        depthWrite={false}
      />
    </mesh>
  );
}

export function NeonWorld() {
  return (
    <World background="#0b0418" parallax={0.035}>
      <Sun />
      <Floor />
      <ParticleMorph
        forms={shapes}
        count={36000}
        size={0.05}
        swirl={0.05}
        reach={1.6}
        push={0.4}
        gain={1.2}
        spread={0.35}
        duration={1.4}
      />
      <Bloom strength={1.1} radius={0.5} threshold={0.28} />
    </World>
  );
}
