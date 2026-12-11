import { useMemo, useRef } from 'react';
import type { THREE } from '@slides/kit';
import {
  ParticleMorph,
  PointerLight,
  World,
  forms,
  smoothDamp,
  useFrame,
  useMode,
  useShot,
} from '@slides/kit';

const type = (text: string, width = 7) =>
  forms.text(text, {
    font: '800 300px "Archivo"',
    width,
    depth: 1.6,
  });

export const shapes = {
  twelve: type('12', 6.5),
  one: type('1', 2.6),
  three: type('3s', 5.2),
  big: type('Aa', 6),
  dot: forms.sphere({ radius: 1.9, shell: 0.03 }),
  arrow: type('→', 5.5),
  faster: type('−30%', 8),
  loose: forms.cloud({ radius: 9, squash: 0.7 }),
};

const ink = '#111111';
export const red = '#ff3b1f';

/** Twelve slabs standing on the floor, one per rule; a shot's `slabs` sets their heights (0–1). */
function Slabs() {
  const shot = useShot();
  const mode = useMode();
  const heights = (shot.slabs as ReadonlyArray<number> | undefined) ?? [];
  const goal = useRef(heights);
  goal.current = heights;
  const meshes = useRef<Array<THREE.Mesh | null>>([]);
  const state = useMemo(
    () => Array.from({ length: 12 }, () => ({ now: 0.15, v: { v: 0 } })),
    [],
  );
  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 20);
    state.forEach((slab, index) => {
      const want = 0.08 + (goal.current[index] ?? 0.1) * 5;
      // Each slab lags its left neighbour a little, so a change sweeps across like a wave.
      slab.now = smoothDamp(
        slab.now,
        want,
        slab.v,
        mode === 'thumb' ? 0 : 0.35 + index * 0.03,
        dt,
      );
      const mesh = meshes.current[index];
      if (!mesh) return;
      mesh.scale.y = slab.now;
      mesh.position.y = -3 + slab.now / 2;
    });
  });
  return (
    <group position={[0.5, -0.6, -7]}>
      {state.map((_, index) => (
        <mesh
          key={index}
          ref={(mesh) => {
            meshes.current[index] = mesh;
          }}
          position={[(index - 5.5) * 1.05, -2.9, 0]}
        >
          <boxGeometry args={[0.5, 1, 0.5]} />
          <meshStandardMaterial
            color={index === 0 ? red : '#f4f1ea'}
            roughness={0.85}
            metalness={0}
          />
        </mesh>
      ))}
    </group>
  );
}

export function SwissWorld() {
  return (
    <World background="#f2efe8" parallax={0.03}>
      <ambientLight intensity={1.6} />
      <directionalLight position={[-6, 10, 6]} intensity={1.4} />
      <PointerLight color={red} intensity={14} lift={2} decay={2} />
      <Slabs />
      <ParticleMorph
        forms={shapes}
        count={26000}
        size={0.07}
        blending="normal"
        palette={[ink, '#3a3a3a']}
        swirl={0.02}
        reach={1.3}
        push={0.7}
        torch={red}
        gain={1}
        spread={0.25}
        duration={1.2}
      />
    </World>
  );
}
