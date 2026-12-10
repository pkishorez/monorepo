import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useReducedMotion } from 'motion/react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { useMode, useShot, useSlide, useTheme } from './context.ts';
import type { Vec3 } from './deck.ts';
import { timing } from './motion.tsx';

// ─── Smooth damping ──────────────────────────────────────────────────────────

/**
 * A critically damped spring toward a moving target (Unity's SmoothDamp). It starts soft, lands on a long
 * ease-out, and keeps its velocity when the target changes mid-flight, so a presenter pressing fast never
 * sees a jump. `time` is roughly how long it takes to get most of the way there.
 */
export const smoothDamp = (
  current: number,
  target: number,
  velocity: { v: number },
  time: number,
  delta: number,
) => {
  if (time <= 0) {
    velocity.v = 0;
    return target;
  }
  const omega = 2 / time;
  const x = omega * delta;
  const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = current - target;
  const temp = (velocity.v + omega * change) * delta;
  velocity.v = (velocity.v - omega * temp) * decay;
  return target + (change + temp) * decay;
};

/** `smoothDamp` for a vector, in place. */
export const smoothDampVector = (
  current: THREE.Vector3,
  target: THREE.Vector3,
  velocity: THREE.Vector3,
  time: number,
  delta: number,
) => {
  const vx = { v: velocity.x };
  const vy = { v: velocity.y };
  const vz = { v: velocity.z };
  current.set(
    smoothDamp(current.x, target.x, vx, time, delta),
    smoothDamp(current.y, target.y, vy, time, delta),
    smoothDamp(current.z, target.z, vz, time, delta),
  );
  velocity.set(vx.v, vy.v, vz.v);
  return current;
};

/** Frame time, capped so a hidden tab coming back does not leap. */
const stepOf = (delta: number) => Math.min(delta, 1 / 20);

// ─── Pointer ─────────────────────────────────────────────────────────────────

const raw = { x: 0, y: 0, at: Number.NEGATIVE_INFINITY, listening: false };

const listen = () => {
  if (raw.listening || typeof window === 'undefined') return;
  raw.listening = true;
  window.addEventListener(
    'pointermove',
    (event) => {
      raw.x = (event.clientX / window.innerWidth) * 2 - 1;
      raw.y = -((event.clientY / window.innerHeight) * 2 - 1);
      raw.at = performance.now();
    },
    { passive: true },
  );
  document.addEventListener('pointerleave', () => {
    raw.at = Number.NEGATIVE_INFINITY;
  });
};

/** How long after the last move the pointer is still "there", before the light drifts on its own. */
const IDLE_AFTER = 3500;

/** The slow path the light wanders when nobody moves the mouse, as on the shared Stage. */
const idlePath = (time: number, out: THREE.Vector2) =>
  out.set(
    Math.sin(time * 0.21) * 0.55 + Math.sin(time * 0.57 + 1.3) * 0.15,
    Math.sin(time * 0.29 + 0.8) * 0.32 + Math.cos(time * 0.43) * 0.1,
  );

/**
 * The pointer in normalised device coordinates (-1..1), smooth-damped, read inside `useFrame`.
 * With no pointer (or none for a few seconds) it drifts on a slow idle path; under reduced motion that
 * path holds still.
 */
export function usePointer(smoothing = 0.35) {
  const mode = useMode();
  const still = useReducedMotion() ?? false;
  const state = useMemo(
    () => ({
      current: new THREE.Vector2(0.3, 0.2),
      velocity: { x: { v: 0 }, y: { v: 0 } },
      goal: new THREE.Vector2(),
      ready: false,
    }),
    [],
  );
  useEffect(listen, []);
  useFrame(({ clock }, delta) => {
    const live = performance.now() - raw.at < IDLE_AFTER && mode !== 'thumb';
    if (live) state.goal.set(raw.x, raw.y);
    else if (still || mode === 'thumb') state.goal.set(0.3, 0.2);
    else idlePath(clock.elapsedTime, state.goal);
    if (!state.ready || mode === 'thumb') {
      state.current.copy(state.goal);
      state.ready = true;
      return;
    }
    // The idle path is slow already; a live pointer gets the requested smoothing.
    const time = live ? smoothing : smoothing * 2;
    const dt = stepOf(delta);
    state.current.set(
      smoothDamp(state.current.x, state.goal.x, state.velocity.x, time, dt),
      smoothDamp(state.current.y, state.goal.y, state.velocity.y, time, dt),
    );
  }, -2);
  return state.current;
}

const ray = new THREE.Vector3();
const forward = new THREE.Vector3();

/** Where the pointer meets the plane the camera is looking at (or `distance` in front of the camera). */
export const pointerPoint = (
  camera: THREE.Camera,
  ndc: THREE.Vector2,
  out: THREE.Vector3,
  distance?: number,
) => {
  const target = (camera.userData.target as THREE.Vector3 | undefined) ?? null;
  const reach =
    distance ??
    (target ? camera.position.distanceTo(target) : camera.position.length());
  ray.set(ndc.x, ndc.y, 0.5).unproject(camera).sub(camera.position).normalize();
  // Stretch the ray so it lands on the focus plane rather than a sphere around the camera.
  camera.getWorldDirection(forward);
  const along = Math.max(0.2, ray.dot(forward));
  return out.copy(camera.position).addScaledVector(ray, reach / along);
};

// ─── World ───────────────────────────────────────────────────────────────────

interface WorldState {
  /** The deck's place as one smooth number: slide index plus how far through its steps. */
  story: number;
}

const WorldContext = createContext<WorldState | null>(null);

/** Inside a `World`: the smoothly flown story position, to drive your own pieces from `useFrame`. */
export const useWorld = () =>
  useContext(WorldContext) ?? ({ story: 0 } as WorldState);

const vec = (value: Vec3 | undefined, fallback: Vec3) =>
  new THREE.Vector3(...(value ?? fallback));

function Rig({
  parallax,
  state,
}: {
  readonly parallax: number;
  readonly state: WorldState;
}) {
  const shot = useShot();
  const { index, step, steps } = useSlide();
  const mode = useMode();
  const still = useReducedMotion() ?? false;
  const pointer = usePointer(0.6);
  const want = useRef(shot);
  want.current = shot;
  const story = index + step / (steps + 1);
  const storyRef = useRef(story);
  storyRef.current = story;
  const rig = useMemo(
    () => ({
      position: vec(shot.camera, [0, 0, 8]),
      target: vec(shot.target, [0, 0, 0]),
      positionVelocity: new THREE.Vector3(),
      targetVelocity: new THREE.Vector3(),
      fov: { now: shot.fov ?? 50, v: { v: 0 } },
      roll: { now: shot.roll ?? 0, v: { v: 0 } },
      story: { v: 0 },
      goalPosition: new THREE.Vector3(),
      goalTarget: new THREE.Vector3(),
      right: new THREE.Vector3(),
      up: new THREE.Vector3(),
    }),
    [],
  );
  const { camera } = useThree();
  useFrame((_, delta) => {
    const current = want.current;
    const snap = mode === 'thumb' || still;
    const time = snap ? 0 : (current.flight ?? timing.flight);
    const dt = stepOf(delta);
    rig.goalPosition.set(...(current.camera ?? [0, 0, 8]));
    rig.goalTarget.set(...(current.target ?? [0, 0, 0]));
    smoothDampVector(
      rig.position,
      rig.goalPosition,
      rig.positionVelocity,
      time,
      dt,
    );
    smoothDampVector(rig.target, rig.goalTarget, rig.targetVelocity, time, dt);
    rig.fov.now = smoothDamp(
      rig.fov.now,
      current.fov ?? 50,
      rig.fov.v,
      time,
      dt,
    );
    rig.roll.now = smoothDamp(
      rig.roll.now,
      current.roll ?? 0,
      rig.roll.v,
      time,
      dt,
    );
    state.story = snap
      ? storyRef.current
      : smoothDamp(state.story, storyRef.current, rig.story, time, dt);

    // A little parallax from the pointer (or its idle drift) keeps a still shot breathing.
    camera.position.copy(rig.position);
    camera.lookAt(rig.target);
    rig.right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    rig.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    const lean = rig.position.distanceTo(rig.target) * parallax;
    camera.position
      .addScaledVector(rig.right, pointer.x * lean)
      .addScaledVector(rig.up, pointer.y * lean * 0.6);
    camera.lookAt(rig.target);
    camera.rotateZ(rig.roll.now);
    camera.userData.target = rig.target;
    const perspective = camera as THREE.PerspectiveCamera;
    if (Math.abs(perspective.fov - rig.fov.now) > 1e-3) {
      perspective.fov = rig.fov.now;
      perspective.updateProjectionMatrix();
    }
  }, -1);
  return null;
}

/**
 * A 3D world mounted once behind every slide (give it to `defineDeck({ world })`). Each slide's `shot`
 * says where the camera is and what the particles become; the World flies there instead of cutting.
 * Paints the theme background (or `background`), so the canvas is opaque.
 */
export function World({
  background,
  parallax = 0.04,
  dpr,
  children,
}: {
  readonly background?: string;
  /** How far the camera leans toward the pointer, as a share of its distance to the target. */
  readonly parallax?: number;
  readonly dpr?: number | [number, number];
  readonly children?: ReactNode;
}) {
  const theme = useTheme();
  const mode = useMode();
  const shot = useShot();
  const state = useMemo<WorldState>(() => ({ story: 0 }), []);
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <Canvas
        dpr={mode === 'thumb' ? 0.6 : (dpr ?? [1, 1.5])}
        frameloop={mode === 'thumb' ? 'demand' : 'always'}
        camera={{
          position: [...(shot.camera ?? [0, 0, 8])],
          fov: shot.fov ?? 50,
          near: 0.05,
          far: 400,
        }}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={[background ?? theme.background]} />
        <WorldContext.Provider value={state}>
          <Rig parallax={parallax} state={state} />
          {children}
        </WorldContext.Provider>
      </Canvas>
    </div>
  );
}

// ─── Light ───────────────────────────────────────────────────────────────────

/**
 * A light that follows the pointer like a torch, smoothly damped; with no pointer it drifts on a slow
 * idle path. Lights meshes in a `World` or `Scene`; `ParticleMorph` reads the same pointer for its glow.
 * `orb` also draws the light as a small bright ball, which `Bloom` turns into a flare.
 */
export function PointerLight({
  color,
  intensity = 40,
  distance = 0,
  decay = 1.6,
  lift = 1.5,
  orb = false,
  smoothing = 0.35,
}: {
  readonly color?: string;
  readonly intensity?: number;
  readonly distance?: number;
  readonly decay?: number;
  /** How far in front of the focus plane, toward the camera, the light sits. */
  readonly lift?: number;
  readonly orb?: boolean;
  readonly smoothing?: number;
}) {
  const theme = useTheme();
  const shot = useShot();
  const pointer = usePointer(smoothing);
  const light = useRef<THREE.PointLight>(null);
  const ball = useRef<THREE.Mesh>(null);
  const goal = useMemo(() => new THREE.Color(), []);
  const point = useMemo(() => new THREE.Vector3(), []);
  const toward = useMemo(() => new THREE.Vector3(), []);
  const hue = color ?? (shot.light as string | undefined) ?? theme.accent;
  useFrame(({ camera }, delta) => {
    pointerPoint(camera, pointer, point);
    toward.copy(camera.position).sub(point).normalize();
    point.addScaledVector(toward, lift);
    goal.set(hue);
    const blend = 1 - Math.exp(-stepOf(delta) * 4);
    if (light.current) {
      light.current.position.copy(point);
      light.current.color.lerp(goal, blend);
    }
    if (ball.current) {
      ball.current.position.copy(point);
      (ball.current.material as THREE.MeshBasicMaterial).color.lerp(
        goal.clone().multiplyScalar(4),
        blend,
      );
    }
  });
  return (
    <>
      <pointLight
        ref={light}
        color={hue}
        intensity={intensity}
        distance={distance}
        decay={decay}
      />
      {orb && (
        <mesh ref={ball}>
          <sphereGeometry args={[0.06, 16, 16]} />
          <meshBasicMaterial color={hue} toneMapped={false} />
        </mesh>
      )}
    </>
  );
}

// ─── Bloom ───────────────────────────────────────────────────────────────────

/**
 * A glow pass (three's UnrealBloom) over everything in its canvas: bright pixels bleed light. Put it inside
 * a `World` or `Scene`. A shot's `glow` overrides `strength`, and it eases between slides.
 */
export function Bloom({
  strength = 0.9,
  radius = 0.55,
  threshold = 0.12,
}: {
  readonly strength?: number;
  readonly radius?: number;
  /** Brightness (0–1) below which nothing glows. */
  readonly threshold?: number;
}) {
  const { gl, scene, camera, size, viewport } = useThree();
  const shot = useShot();
  const goal = useRef(strength);
  goal.current = (shot.glow as number | undefined) ?? strength;
  const velocity = useMemo(() => ({ v: 0 }), []);
  const [composer, bloom] = useMemo(() => {
    const chain = new EffectComposer(gl);
    chain.addPass(new RenderPass(scene, camera));
    const pass = new UnrealBloomPass(
      new THREE.Vector2(size.width, size.height),
      goal.current,
      radius,
      threshold,
    );
    chain.addPass(pass);
    chain.addPass(new OutputPass());
    return [chain, pass] as const;
    // Rebuilt only for a new renderer, scene or camera; size and settings are set below.
  }, [gl, scene, camera]);
  useEffect(() => {
    composer.setPixelRatio(viewport.dpr);
    composer.setSize(size.width, size.height);
  }, [composer, size.width, size.height, viewport.dpr]);
  useEffect(() => {
    bloom.radius = radius;
    bloom.threshold = threshold;
  }, [bloom, radius, threshold]);
  useEffect(() => () => composer.dispose(), [composer]);
  useFrame((_, delta) => {
    bloom.strength = smoothDamp(
      bloom.strength,
      goal.current,
      velocity,
      0.5,
      stepOf(delta),
    );
    composer.render(delta);
  }, 1);
  return null;
}

// ─── Studio ──────────────────────────────────────────────────────────────────

/** A black room with a few long light bars: the high-contrast reflections that make chrome read as chrome. */
const stripRoom = () => {
  const room = new THREE.Scene();
  room.background = new THREE.Color('#000000');
  const bars: ReadonlyArray<{
    at: [number, number, number];
    size: [number, number];
    turn: [number, number, number];
    glow: number;
  }> = [
    { at: [0, 6, 0], size: [14, 1.2], turn: [Math.PI / 2, 0, 0], glow: 3 },
    { at: [-7, 1, -2], size: [1.4, 9], turn: [0, Math.PI / 2.4, 0], glow: 2.2 },
    { at: [7, 0.5, -1], size: [1, 8], turn: [0, -Math.PI / 2.4, 0], glow: 1.6 },
    { at: [0, -1, -8], size: [10, 0.6], turn: [0, 0, 0], glow: 1.2 },
    { at: [2, -5, 3], size: [6, 6], turn: [-Math.PI / 2, 0, 0], glow: 0.25 },
  ];
  for (const bar of bars) {
    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(...bar.size),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(1, 1, 1).multiplyScalar(bar.glow),
        side: THREE.DoubleSide,
      }),
    );
    panel.position.set(...bar.at);
    panel.rotation.set(...bar.turn);
    room.add(panel);
  }
  return room;
};

/**
 * Reflections for every metal and glossy material in its canvas, so chrome has something to mirror. `room` is a
 * soft photo studio (three's RoomEnvironment); `strips` is a black room with long light bars, for liquid chrome.
 * Draws nothing itself.
 */
export function Studio({
  look = 'room',
  intensity = 1,
}: {
  readonly look?: 'room' | 'strips';
  readonly intensity?: number;
}) {
  const { gl, scene } = useThree();
  useEffect(() => {
    const generator = new THREE.PMREMGenerator(gl);
    const room = look === 'room' ? new RoomEnvironment() : stripRoom();
    const map = generator.fromScene(room, 0.03).texture;
    scene.environment = map;
    scene.environmentIntensity = intensity;
    return () => {
      scene.environment = null;
      map.dispose();
      room.traverse((each) => {
        if (each instanceof THREE.Mesh) {
          each.geometry.dispose();
          (each.material as THREE.Material).dispose();
        }
      });
      generator.dispose();
    };
  }, [gl, scene, look, intensity]);
  return null;
}
