import { useMemo } from 'react';
import {
  Bloom,
  Counter,
  ParticleMorph,
  PointerLight,
  THREE,
  World,
  forms,
  motion,
  seeded,
  spring,
  useFrame,
  useMode,
  useSlide,
  useTheme,
  useWorld,
  type Form,
} from '@slides/kit';

/** Many slow currents side by side: one request's path through the dark. */
const current = (): Form =>
  forms.points((index, _, random) => {
    const lane = index % 9;
    const x = (random() - 0.5) * 22;
    const phase = lane * 0.7;
    const y =
      Math.sin(x * 0.35 + phase) * 1.1 +
      (lane - 4) * 0.42 +
      Math.sin(x * 0.9) * 0.15;
    const z = Math.cos(x * 0.25 + phase) * 1.6 + (random() - 0.5) * 0.18;
    return [
      x,
      y + 1.3 + (random() - 0.5) * 0.08,
      z,
      lane === 4 ? 1 : lane / 12,
    ];
  }, 21);

/** A jellyfish: a soft bell with arms trailing below it. */
const jelly = (): Form =>
  forms.points((index, _, random) => {
    if (index % 3 !== 0) {
      const theta = random() * Math.PI * 2;
      const phi = Math.pow(random(), 0.8) * Math.PI * 0.5;
      const radius = 2.4 * (1 + Math.sin(theta * 8) * 0.03);
      return [
        Math.sin(phi) * Math.cos(theta) * radius,
        Math.cos(phi) * radius * 0.75 + 0.6,
        Math.sin(phi) * Math.sin(theta) * radius,
        0.3 + phi * 0.4,
      ];
    }
    const arm = Math.floor(random() * 14);
    const angle = (arm / 14) * Math.PI * 2;
    const down = random();
    const reach = 1.9 - down * 0.9;
    const sway = Math.sin(down * 7 + arm) * 0.35;
    return [
      Math.cos(angle) * reach + sway,
      0.6 - down * 6.5,
      Math.sin(angle) * reach + Math.cos(down * 5 + arm) * 0.3,
      1,
    ];
  }, 22);

/** A school wheeling in a ring: metrics, many points moving as one. */
const school = (): Form =>
  forms.points((_, __, random) => {
    const angle = random() * Math.PI * 2;
    const ring = 3.6 + Math.sin(angle * 3) * 0.6;
    const spread = 0.55;
    const gauss = () =>
      Math.sqrt(-2 * Math.log(Math.max(1e-6, random()))) *
      Math.cos(Math.PI * 2 * random());
    return [
      Math.cos(angle) * ring + gauss() * spread,
      Math.sin(angle * 2) * 0.9 + gauss() * spread * 0.6,
      Math.sin(angle) * ring + gauss() * spread,
      (Math.sin(angle * 3) + 1) / 2,
    ];
  }, 23);

/** The same school, with one knot of particles pulled off on its own: the anomaly. */
const anomaly = (): Form => {
  const base = school();
  return async (count) => {
    const data = await base(count);
    const positions = Float32Array.from(data.positions);
    const tones = Float32Array.from(data.tones ?? new Float32Array(count));
    const random = seeded(24);
    for (let index = 0; index < count; index += 11) {
      const [x, y, z] = [random() - 0.5, random() - 0.5, random() - 0.5];
      const reach =
        (0.5 * Math.pow(random(), 0.7)) / Math.max(0.01, Math.hypot(x, y, z));
      positions[index * 3] = 4.8 + x * reach;
      positions[index * 3 + 1] = 2.2 + y * reach;
      positions[index * 3 + 2] = 1.2 + z * reach;
      tones[index] = 1.4;
    }
    return { positions, tones };
  };
};

export const shapes = {
  snow: forms.cloud({ radius: 14, squash: 0.8, seed: 20 }),
  current: current(),
  jelly: jelly(),
  school: school(),
  anomaly: anomaly(),
  light: forms.text('bring a light', {
    font: 'italic 300 200px "Fraunces"',
    width: 13,
    depth: 0.8,
  }),
};

const depthsVertex = /* glsl */ `
varying vec3 vWorld;
void main() {
  vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const depthsFragment = /* glsl */ `
uniform float uDepth;
uniform float uTime;
varying vec3 vWorld;
void main() {
  vec3 dir = normalize(vWorld);
  float up = dir.y * 0.5 + 0.5;
  vec3 surface = mix(vec3(0.01, 0.07, 0.1), vec3(0.0, 0.006, 0.014), smoothstep(0.0, 0.8, uDepth));
  vec3 floor = vec3(0.0, 0.004, 0.012);
  vec3 col = mix(floor, surface, pow(up, 2.2));
  // Faint light shafts from above, fading as we sink.
  float shafts = sin(dir.x * 18.0 + uTime * 0.15) * sin(dir.z * 13.0 - uTime * 0.1);
  col += vec3(0.006, 0.025, 0.03) * smoothstep(0.4, 1.0, shafts) * pow(up, 6.0) * (1.0 - uDepth);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

/** The water itself: a gradient sky above, black below, getting darker as the deck sinks. */
function Depths({ slides }: { readonly slides: number }) {
  const world = useWorld();
  const uniforms = useMemo(
    () => ({ uDepth: { value: 0 }, uTime: { value: 0 } }),
    [],
  );
  useFrame(({ clock }) => {
    uniforms.uDepth.value = Math.min(1, world.story / Math.max(1, slides - 1));
    uniforms.uTime.value = clock.elapsedTime;
  });
  return (
    <mesh scale={90}>
      <sphereGeometry args={[1, 48, 32]} />
      <shaderMaterial
        vertexShader={depthsVertex}
        fragmentShader={depthsFragment}
        uniforms={uniforms}
        side={THREE.BackSide}
        depthWrite={false}
      />
    </mesh>
  );
}

const snowVertex = /* glsl */ `
uniform float uRise;
uniform float uTime;
uniform float uScale;
attribute float aSeed;
varying float vSeed;
void main() {
  vec3 p = position;
  // Marine snow drifts down slowly, and rushes up past us each time the deck sinks a slide.
  p.y = mod(p.y - uTime * 0.12 + uRise * 9.0 + 15.0, 30.0) - 15.0;
  p.x += sin(uTime * 0.3 + aSeed * 20.0) * 0.2;
  vec4 mv = viewMatrix * vec4(p + cameraPosition, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = (0.04 + aSeed * 0.05) * uScale / max(0.1, -mv.z);
  vSeed = aSeed;
}`;

const snowFragment = /* glsl */ `
varying float vSeed;
void main() {
  float r = length(gl_PointCoord - 0.5);
  if (r > 0.5) discard;
  float a = pow(1.0 - r * 2.0, 2.0) * (0.25 + vSeed * 0.5);
  gl_FragColor = vec4(vec3(0.55, 0.95, 1.0) * a, a);
  #include <colorspace_fragment>
}`;

/** Drifting specks around the camera: they stream upward on every slide change, so we feel ourselves sink. */
function Snow({ count = 5000 }: { readonly count?: number }) {
  const world = useWorld();
  const [geometry, uniforms] = useMemo(() => {
    const random = seeded(30);
    const where = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    for (let index = 0; index < count; index += 1) {
      where[index * 3] = (random() - 0.5) * 30;
      where[index * 3 + 1] = (random() - 0.5) * 30;
      where[index * 3 + 2] = (random() - 0.5) * 30;
      seeds[index] = random();
    }
    const made = new THREE.BufferGeometry();
    made.setAttribute('position', new THREE.BufferAttribute(where, 3));
    made.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    const values = {
      uRise: { value: 0 },
      uTime: { value: 0 },
      uScale: { value: 500 },
    };
    return [made, values] as [THREE.BufferGeometry, typeof values];
  }, [count]);
  useFrame(({ clock, size, viewport }) => {
    uniforms.uRise.value = world.story;
    uniforms.uTime.value = clock.elapsedTime;
    uniforms.uScale.value = (size.height * viewport.dpr) / 2;
  });
  return (
    <points geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        vertexShader={snowVertex}
        fragmentShader={snowFragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

const depths = [0, 200, 1000, 1800, 2600, 3400, 4100, 4600];

/** A depth gauge on the right edge. It lives in the world, not a slide, so it glides instead of redrawing. */
function Gauge() {
  const theme = useTheme();
  const mode = useMode();
  const { index } = useSlide();
  const share = index / (depths.length - 1);
  return (
    <div
      style={{
        position: 'absolute',
        right: 96,
        top: 180,
        bottom: 180,
        width: 160,
        fontFamily: theme.mono,
        color: theme.muted,
        fontSize: 18,
        letterSpacing: '0.14em',
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          position: 'absolute',
          right: 0,
          top: 0,
          bottom: 0,
          width: 1,
          background:
            'linear-gradient(to bottom, rgba(120,240,255,0.5), rgba(120,240,255,0.06))',
        }}
      />
      {[0, 0.25, 0.5, 0.75, 1].map((tick) => (
        <div
          key={tick}
          style={{
            position: 'absolute',
            right: 0,
            top: `${tick * 100}%`,
            width: 12,
            height: 1,
            background: 'rgba(120,240,255,0.35)',
          }}
        />
      ))}
      <motion.div
        initial={false}
        animate={{ y: share * 720 }}
        transition={mode === 'thumb' ? { duration: 0 } : spring.morph}
        style={{
          position: 'absolute',
          right: -5,
          top: -14,
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          color: theme.foreground,
          whiteSpace: 'nowrap',
        }}
      >
        <span>
          −<Counter to={depths[index] ?? 0} duration={0.9} /> m
        </span>
        <span
          style={{
            width: 11,
            height: 11,
            borderRadius: 6,
            background: theme.accent,
            boxShadow: `0 0 16px ${theme.accent}`,
          }}
        />
      </motion.div>
    </div>
  );
}

export function AbyssWorld() {
  return (
    <>
      <World parallax={0.06}>
        <Depths slides={depths.length} />
        <Snow />
        <ParticleMorph
          forms={shapes}
          count={30000}
          size={0.06}
          swirl={0.6}
          reach={2.6}
          push={-0.45}
          gain={1.4}
          spread={0.6}
          duration={2}
        />
        <PointerLight orb lift={0.4} intensity={0} smoothing={0.6} />
        <Bloom strength={0.95} radius={0.45} threshold={0.2} />
      </World>
      <Gauge />
    </>
  );
}
