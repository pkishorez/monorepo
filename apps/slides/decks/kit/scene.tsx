import { type CSSProperties, type ReactNode, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useMode, useTheme } from './context.ts';

export { useFrame, useThree } from '@react-three/fiber';
export { THREE };

export function Scene({
  camera = [0, 0, 6],
  fov = 45,
  style,
  className,
  children,
}: {
  readonly camera?: readonly [number, number, number];
  readonly fov?: number;
  readonly style?: CSSProperties;
  readonly className?: string;
  readonly children?: ReactNode;
}) {
  const mode = useMode();
  return (
    <div
      className={className}
      style={{ position: 'absolute', inset: 0, ...style }}
    >
      <Canvas
        dpr={mode === 'thumb' ? 0.5 : [1, 1.75]}
        frameloop={mode === 'thumb' ? 'demand' : 'always'}
        camera={{ position: [...camera], fov }}
        gl={{ antialias: true, alpha: true }}
      >
        {children}
      </Canvas>
    </div>
  );
}

export function Lights({ intensity = 1 }: { readonly intensity?: number }) {
  const theme = useTheme();
  return (
    <>
      <ambientLight intensity={0.25 * intensity} />
      <directionalLight position={[4, 6, 5]} intensity={2.2 * intensity} />
      <pointLight
        position={[-5, -2, 3]}
        intensity={30 * intensity}
        color={theme.accent2}
      />
      <pointLight
        position={[5, 1, -2]}
        intensity={30 * intensity}
        color={theme.accent}
      />
    </>
  );
}

export function Blob({
  radius = 1.6,
  wobble = 0.35,
  speed = 0.8,
  color,
  position = [0, 0, 0],
}: {
  readonly radius?: number;
  readonly wobble?: number;
  readonly speed?: number;
  readonly color?: string;
  readonly position?: readonly [number, number, number];
}) {
  const theme = useTheme();
  const mesh = useRef<THREE.Mesh>(null);
  const geometry = useMemo(
    () => new THREE.IcosahedronGeometry(radius, 64),
    [radius],
  );
  const rest = useMemo(
    () => Float32Array.from(geometry.attributes.position!.array),
    [geometry],
  );
  useFrame(({ clock }) => {
    const time = clock.elapsedTime * speed;
    const position = geometry.attributes.position!;
    const vertex = new THREE.Vector3();
    for (let index = 0; index < position.count; index += 1) {
      vertex.fromArray(rest, index * 3);
      const direction = vertex.clone().normalize();
      const bump =
        Math.sin(direction.x * 3 + time) *
        Math.cos(direction.y * 4 + time * 1.3) *
        Math.sin(direction.z * 2.5 + time * 0.7);
      vertex.addScaledVector(direction, bump * wobble);
      position.setXYZ(index, vertex.x, vertex.y, vertex.z);
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
    if (mesh.current) mesh.current.rotation.y = time * 0.2;
  });
  return (
    <mesh ref={mesh} geometry={geometry} position={[...position]}>
      <meshPhysicalMaterial
        color={color ?? theme.accent}
        roughness={0.15}
        metalness={0.2}
        clearcoat={1}
        iridescence={1}
        iridescenceIOR={1.4}
      />
    </mesh>
  );
}

export function Knot({
  color,
  wireframe = false,
  speed = 0.4,
  scale = 1,
}: {
  readonly color?: string;
  readonly wireframe?: boolean;
  readonly speed?: number;
  readonly scale?: number;
}) {
  const theme = useTheme();
  const mesh = useRef<THREE.Mesh>(null);
  useFrame((_, delta) => {
    if (!mesh.current) return;
    mesh.current.rotation.x += delta * speed * 0.6;
    mesh.current.rotation.y += delta * speed;
  });
  return (
    <mesh ref={mesh} scale={scale}>
      <torusKnotGeometry args={[1.1, 0.34, 320, 48, 2, 3]} />
      <meshStandardMaterial
        color={color ?? theme.accent}
        metalness={0.85}
        roughness={0.18}
        wireframe={wireframe}
      />
    </mesh>
  );
}

export function Particles({
  count = 6000,
  radius = 4,
  arms = 3,
  spin = 0.12,
  size = 0.035,
  colors,
}: {
  readonly count?: number;
  readonly radius?: number;
  readonly arms?: number;
  readonly spin?: number;
  readonly size?: number;
  readonly colors?: readonly [string, string];
}) {
  const theme = useTheme();
  const points = useRef<THREE.Points>(null);
  const [positions, tints] = useMemo(() => {
    const inner = new THREE.Color(colors?.[0] ?? theme.accent2);
    const outer = new THREE.Color(colors?.[1] ?? theme.accent);
    const where = new Float32Array(count * 3);
    const tint = new Float32Array(count * 3);
    for (let index = 0; index < count; index += 1) {
      const distance = Math.pow(Math.random(), 1.6) * radius;
      const angle = ((index % arms) / arms) * Math.PI * 2 + distance * 1.1;
      const scatter = () =>
        Math.pow(Math.random(), 3) * (Math.random() < 0.5 ? 1 : -1) * 0.5;
      where[index * 3] = Math.cos(angle) * distance + scatter();
      where[index * 3 + 1] = scatter() * 0.6;
      where[index * 3 + 2] = Math.sin(angle) * distance + scatter();
      const mixed = inner.clone().lerp(outer, distance / radius);
      tint[index * 3] = mixed.r;
      tint[index * 3 + 1] = mixed.g;
      tint[index * 3 + 2] = mixed.b;
    }
    return [where, tint];
    // Keyed by the colour values, so an inline array doesn't rebuild the galaxy every render.
  }, [
    count,
    radius,
    arms,
    colors?.[0],
    colors?.[1],
    theme.accent,
    theme.accent2,
  ]);
  useFrame((_, delta) => {
    if (points.current) points.current.rotation.y += delta * spin;
  });
  return (
    <points ref={points} rotation={[0.5, 0, 0.15]}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[tints, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={size}
        vertexColors
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        sizeAttenuation
      />
    </points>
  );
}

export function Globe({
  points = 2400,
  radius = 2,
  color,
  speed = 0.15,
}: {
  readonly points?: number;
  readonly radius?: number;
  readonly color?: string;
  readonly speed?: number;
}) {
  const theme = useTheme();
  const group = useRef<THREE.Points>(null);
  const positions = useMemo(() => {
    const where = new Float32Array(points * 3);
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let index = 0; index < points; index += 1) {
      const y = 1 - (index / (points - 1)) * 2;
      const ring = Math.sqrt(1 - y * y);
      const theta = golden * index;
      where[index * 3] = Math.cos(theta) * ring * radius;
      where[index * 3 + 1] = y * radius;
      where[index * 3 + 2] = Math.sin(theta) * ring * radius;
    }
    return where;
  }, [points, radius]);
  useFrame((_, delta) => {
    if (group.current) group.current.rotation.y += delta * speed;
  });
  return (
    <points ref={group} rotation={[0.35, 0, 0]}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={0.03}
        color={color ?? theme.accent}
        sizeAttenuation
      />
    </points>
  );
}

export function Drifting({
  speed = 0.15,
  children,
}: {
  readonly speed?: number;
  readonly children?: ReactNode;
}) {
  const group = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!group.current) return;
    const time = clock.elapsedTime * speed;
    group.current.rotation.x = Math.sin(time) * 0.3;
    group.current.rotation.y = time;
  });
  return <group ref={group}>{children}</group>;
}
