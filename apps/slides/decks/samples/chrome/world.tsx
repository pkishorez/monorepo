import { useMemo, useRef } from 'react';
import {
  Bloom,
  ParticleMorph,
  PointerLight,
  Studio,
  THREE,
  World,
  forms,
  smoothDamp,
  smoothDampVector,
  useFrame,
  useMode,
  useShot,
  type Vec3,
} from '@slides/kit';

export const shapes = {
  halo: forms.ring({ radius: 3.4, width: 1.6, thickness: 0.12 }),
  dust: forms.cloud({ radius: 10, squash: 0.6 }),
  window: forms.moved(forms.box({ size: [7.2, 4.05, 0.05] }), [0, 0, -0.5]),
  code: forms.text('</>', { font: '700 260px "Syne"', width: 7.5, depth: 0.8 }),
  helix: forms.helix({ radius: 2.6, height: 9, turns: 2.5, strands: 3 }),
  apps: forms.points((index, _, random) => {
    // Three floating windows side by side: the live apps.
    const pane = index % 3;
    const edge = random() < 0.5;
    let x = (random() - 0.5) * 3.2;
    let y = (random() - 0.5) * 2;
    if (edge) {
      if (random() < 0.5) x = random() < 0.5 ? -1.6 : 1.6;
      else y = random() < 0.5 ? -1 : 1;
    }
    return [
      x + (pane - 1) * 3.8,
      y + (pane === 1 ? 0.6 : -0.2),
      pane === 1 ? 0.5 : -0.5,
      pane / 2,
    ];
  }, 51),
  version: forms.text('1.0', {
    font: '800 300px "Syne"',
    width: 6.5,
    depth: 0.9,
  }),
  orbit: forms.galaxy({ radius: 7, arms: 2, twist: 0.6, thickness: 0.08 }),
};

interface BlobShot {
  readonly at?: Vec3;
  readonly scale?: number;
  readonly wobble?: number;
}

/** The liquid chrome drop. A shot's `blob` moves it, sizes it and sets how much it ripples. */
function Drop() {
  const shot = useShot();
  const mode = useMode();
  const blob = (shot.blob as BlobShot | undefined) ?? {};
  const goal = useRef(blob);
  goal.current = blob;
  const mesh = useRef<THREE.Mesh>(null);
  const geometry = useMemo(() => new THREE.SphereGeometry(1, 128, 96), []);
  const rest = useMemo(
    () => Float32Array.from(geometry.attributes.position!.array),
    [geometry],
  );
  const state = useMemo(
    () => ({
      at: new THREE.Vector3(...(blob.at ?? [0, 0, 0])),
      atV: new THREE.Vector3(),
      want: new THREE.Vector3(),
      scale: { now: blob.scale ?? 1.6, v: { v: 0 } },
      wobble: { now: blob.wobble ?? 0.25, v: { v: 0 } },
    }),
    [],
  );
  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 1 / 20);
    const time = mode === 'thumb' ? 0 : 0.6;
    const want = goal.current;
    state.want.set(...(want.at ?? [0, 0, 0]));
    smoothDampVector(state.at, state.want, state.atV, time, dt);
    state.scale.now = smoothDamp(
      state.scale.now,
      want.scale ?? 1.6,
      state.scale.v,
      time,
      dt,
    );
    state.wobble.now = smoothDamp(
      state.wobble.now,
      want.wobble ?? 0.25,
      state.wobble.v,
      time * 1.4,
      dt,
    );
    const t = clock.elapsedTime * 0.7;
    const position = geometry.attributes.position!;
    const amount = state.wobble.now;
    for (let index = 0; index < position.count; index += 1) {
      const x = rest[index * 3]!;
      const y = rest[index * 3 + 1]!;
      const z = rest[index * 3 + 2]!;
      const bump =
        Math.sin(x * 2.6 + t) * Math.cos(y * 3.1 + t * 1.3) * 0.6 +
        Math.sin(z * 4.2 - t * 0.9 + y * 1.7) * 0.4;
      const push = 1 + bump * amount;
      position.setXYZ(index, x * push, y * push, z * push);
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
    if (mesh.current) {
      mesh.current.position.copy(state.at);
      mesh.current.scale.setScalar(state.scale.now);
      mesh.current.rotation.y = t * 0.3;
    }
  });
  return (
    <mesh ref={mesh} geometry={geometry}>
      <meshPhysicalMaterial
        color="#c9ccd6"
        metalness={1}
        roughness={0.04}
        iridescence={1}
        iridescenceIOR={1.6}
        iridescenceThicknessRange={[180, 720]}
        clearcoat={1}
        clearcoatRoughness={0.05}
      />
    </mesh>
  );
}

export function ChromeWorld() {
  return (
    <World background="#0c0c10" parallax={0.05}>
      <Studio look="strips" intensity={1} />
      <ambientLight intensity={0.1} />
      <PointerLight color="#ffffff" intensity={22} lift={2.4} decay={2} />
      <Drop />
      <ParticleMorph
        forms={shapes}
        count={22000}
        size={0.045}
        swirl={0.15}
        spin={0.08}
        reach={1.4}
        push={0.5}
        gain={1}
        spread={0.45}
        duration={1.5}
      />
      <Bloom strength={0.5} radius={0.45} threshold={0.75} />
    </World>
  );
}
