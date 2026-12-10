import { useMemo, useRef } from 'react';
import { Scene, THREE, useFrame } from '@slides/kit';

// A gas giant drawn by a fragment shader: warped bands, storms, a lit side and a rim.
const surfaceVertex = /* glsl */ `
varying vec3 vNormal;
varying vec3 vPos;
void main() {
  vNormal = normalize(normalMatrix * normal);
  vPos = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const surfaceFragment = /* glsl */ `
uniform float uTime;
uniform vec3 uDeep;
uniform vec3 uBand;
uniform vec3 uGlow;
uniform vec3 uFlare;
varying vec3 vNormal;
varying vec3 vPos;

float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 45.164))) * 43758.5453); }
float noise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
float fbm(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
  return v;
}

void main() {
  vec3 p = normalize(vPos);
  float warp = fbm(p * 2.6 + vec3(uTime * 0.04, 0.0, uTime * 0.02));
  float bands = sin(p.y * 13.0 + warp * 6.0) * 0.5 + 0.5;
  float fine = sin(p.y * 41.0 + warp * 9.0) * 0.5 + 0.5;
  vec3 col = mix(uDeep, uBand, bands * 0.85 + fine * 0.15);
  float storm = smoothstep(0.62, 0.9, fbm(p * 5.0 - vec3(uTime * 0.06)));
  col = mix(col, uGlow, storm * 0.55);
  float spot = smoothstep(0.22, 0.0, distance(p, normalize(vec3(0.55, -0.28, 0.78))));
  col = mix(col, uFlare, spot * 0.85);

  vec3 light = normalize(vec3(-0.55, 0.35, 0.75));
  float diff = clamp(dot(vNormal, light), 0.0, 1.0);
  float rim = pow(1.0 - abs(dot(vNormal, vec3(0.0, 0.0, 1.0))), 2.6);
  col = col * (0.1 + diff * 1.2) + uGlow * rim * 0.55;
  gl_FragColor = vec4(col, 1.0);
}`;

const haloVertex = /* glsl */ `
varying vec3 vNormal;
void main() {
  vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const haloFragment = /* glsl */ `
uniform vec3 uGlow;
varying vec3 vNormal;
void main() {
  float facing = clamp(-dot(vNormal, vec3(0.0, 0.0, 1.0)), 0.0, 1.0);
  float glow = pow(facing, 1.6) * 3.2;
  gl_FragColor = vec4(uGlow * glow, glow);
}`;

const ringVertex = /* glsl */ `
varying vec2 vUv;
varying vec3 vPos;
void main() {
  vPos = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const ringFragment = /* glsl */ `
uniform vec3 uGlow;
uniform vec3 uFlare;
uniform float uInner;
uniform float uOuter;
varying vec3 vPos;
void main() {
  float r = (length(vPos.xy) - uInner) / (uOuter - uInner);
  float lanes = 0.55 + 0.45 * sin(r * 70.0) * sin(r * 23.0 + 1.3);
  float edge = smoothstep(0.0, 0.08, r) * smoothstep(1.0, 0.85, r);
  float gap = smoothstep(0.02, 0.0, abs(r - 0.62));
  vec3 col = mix(uGlow, uFlare, smoothstep(0.55, 1.0, r) * 0.6);
  float alpha = lanes * edge * (1.0 - gap) * 0.7;
  gl_FragColor = vec4(col * alpha, alpha);
}`;

export const palette = {
  deep: '#060b2a',
  band: '#1d4fd8',
  glow: '#7cf5ff',
  flare: '#ff7a45',
};

function Giant({ tilt = 0.42 }: { readonly tilt?: number }) {
  const group = useRef<THREE.Group>(null);
  const moons = useRef<THREE.Group>(null);
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(palette.deep) },
      uBand: { value: new THREE.Color(palette.band) },
      uGlow: { value: new THREE.Color(palette.glow) },
      uFlare: { value: new THREE.Color(palette.flare) },
      uInner: { value: 1.45 },
      uOuter: { value: 2.45 },
    }),
    [],
  );
  useFrame(({ clock }) => {
    const time = clock.elapsedTime;
    uniforms.uTime.value = time;
    if (group.current) group.current.rotation.y = time * 0.08;
    if (moons.current) moons.current.rotation.y = time * 0.35;
  });
  return (
    <group rotation={[0.12, 0, tilt * 0.35]}>
      <group ref={group}>
        <mesh>
          <sphereGeometry args={[1.2, 96, 96]} />
          <shaderMaterial
            vertexShader={surfaceVertex}
            fragmentShader={surfaceFragment}
            uniforms={uniforms}
          />
        </mesh>
      </group>
      <mesh scale={1.24}>
        <sphereGeometry args={[1.2, 64, 64]} />
        <shaderMaterial
          vertexShader={haloVertex}
          fragmentShader={haloFragment}
          uniforms={uniforms}
          side={THREE.BackSide}
          blending={THREE.AdditiveBlending}
          transparent
          depthWrite={false}
        />
      </mesh>
      <mesh rotation={[Math.PI / 2 - tilt, 0, 0]}>
        <ringGeometry args={[1.45, 2.45, 160, 1]} />
        <shaderMaterial
          vertexShader={ringVertex}
          fragmentShader={ringFragment}
          uniforms={uniforms}
          side={THREE.DoubleSide}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <group ref={moons} rotation={[0.25, 0, -0.1]}>
        <mesh position={[3.05, 0, 0]}>
          <sphereGeometry args={[0.14, 32, 32]} />
          <meshStandardMaterial
            color={palette.flare}
            emissive={palette.flare}
            emissiveIntensity={0.9}
          />
        </mesh>
        <mesh position={[-2.2, 0.1, -2.1]}>
          <sphereGeometry args={[0.08, 24, 24]} />
          <meshStandardMaterial
            color={palette.glow}
            emissive={palette.glow}
            emissiveIntensity={0.8}
          />
        </mesh>
      </group>
    </group>
  );
}

/** The deck's planet: a shader gas giant with a ring and two moons, in its own canvas. */
export function Planet() {
  return (
    <Scene camera={[0, 0.4, 8.4]} fov={40}>
      <ambientLight intensity={0.4} />
      <Giant />
    </Scene>
  );
}
