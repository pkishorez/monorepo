import { useMemo, useRef } from 'react';
import {
  Frame,
  Layer,
  Scene,
  SplitText,
  Stagger,
  THREE,
  Title,
  slide,
  useFrame,
  useTheme,
} from '@slides/kit';
import { Backdrop, C, Prompt } from '../parts.tsx';

interface Graph {
  readonly nodes: ReadonlyArray<THREE.Vector3>;
  readonly edges: ReadonlyArray<readonly [number, number]>;
}

/** The app's tree in space: a root, three Actors, and their Children on a lower ring. */
const buildGraph = (): Graph => {
  const nodes: THREE.Vector3[] = [new THREE.Vector3(0, 1.75, 0)];
  const edges: Array<readonly [number, number]> = [];
  const counts = [2, 2, 3];
  counts.forEach((count, branch) => {
    const angle = (branch / counts.length) * Math.PI * 2;
    const parent =
      nodes.push(
        new THREE.Vector3(Math.cos(angle) * 1.5, 0.35, Math.sin(angle) * 1.5),
      ) - 1;
    edges.push([0, parent]);
    for (let leaf = 0; leaf < count; leaf += 1) {
      const spread = angle + (leaf - (count - 1) / 2) * 0.55;
      const child =
        nodes.push(
          new THREE.Vector3(
            Math.cos(spread) * 2.7,
            -1.25,
            Math.sin(spread) * 2.7,
          ),
        ) - 1;
      edges.push([parent, child]);
    }
  });
  return { nodes, edges };
};

function Tree() {
  const group = useRef<THREE.Group>(null);
  const pulses = useRef<Array<THREE.Mesh | null>>([]);
  const graph = useMemo(buildGraph, []);
  const lines = useMemo(() => {
    const where = new Float32Array(graph.edges.length * 6);
    graph.edges.forEach(([from, to], index) => {
      graph.nodes[from]!.toArray(where, index * 6);
      graph.nodes[to]!.toArray(where, index * 6 + 3);
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(where, 3));
    return geometry;
  }, [graph]);
  const riders = useMemo(
    () =>
      graph.edges.map((_, index) => ({
        edge: index,
        offset: (index * 0.37) % 1,
        speed: 0.22 + (index % 3) * 0.06,
      })),
    [graph],
  );

  useFrame(({ clock }, delta) => {
    if (group.current) {
      group.current.rotation.y += delta * 0.12;
      group.current.rotation.x =
        0.18 + Math.sin(clock.elapsedTime * 0.2) * 0.05;
    }
    riders.forEach((rider, index) => {
      const mesh = pulses.current[index];
      if (!mesh) return;
      const [from, to] = graph.edges[rider.edge]!;
      const t = (clock.elapsedTime * rider.speed + rider.offset) % 1;
      mesh.position.lerpVectors(graph.nodes[from]!, graph.nodes[to]!, t);
      mesh.scale.setScalar(Math.sin(t * Math.PI) * 1.2 + 0.2);
    });
  });

  return (
    <group ref={group} position={[0, -0.1, 0]}>
      <lineSegments geometry={lines}>
        <lineBasicMaterial color={C.green} transparent opacity={0.35} />
      </lineSegments>
      {graph.nodes.map((node, index) => (
        <group key={index} position={node}>
          <mesh>
            <icosahedronGeometry
              args={[
                index === 0 ? 0.17 : [1, 4, 7].includes(index) ? 0.12 : 0.085,
                2,
              ]}
            />
            <meshBasicMaterial color={index === 0 ? C.blue : C.green} />
          </mesh>
          <mesh>
            <icosahedronGeometry args={[index === 0 ? 0.36 : 0.2, 2]} />
            <meshBasicMaterial
              color={index === 0 ? C.blue : C.green}
              transparent
              opacity={0.1}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        </group>
      ))}
      {riders.map((rider, index) => (
        <mesh
          key={rider.edge}
          ref={(mesh) => void (pulses.current[index] = mesh)}
        >
          <icosahedronGeometry args={[0.045, 1]} />
          <meshBasicMaterial color={index % 3 === 0 ? C.blue : '#d9ffe9'} />
        </mesh>
      ))}
    </group>
  );
}

function Alive() {
  const theme = useTheme();
  return (
    <>
      <Layer style={{ left: 760 }}>
        <Scene camera={[0, 0.1, 9.6]} fov={38}>
          <Tree />
        </Scene>
      </Layer>
      <Layer
        style={{
          background:
            'linear-gradient(90deg, rgba(5,8,7,0.96) 0%, rgba(5,8,7,0.85) 38%, rgba(5,8,7,0) 62%)',
          pointerEvents: 'none',
        }}
      />
      <Frame style={{ width: 1000 }}>
        <Prompt>07 · alive</Prompt>
        <Title size={92} style={{ marginTop: 22 }}>
          <SplitText text="One mailbox." effect="blur" />
          <br />
          <SplitText text="One Snapshot." effect="blur" delay={0.1} />
          <br />
          <SplitText
            text="Many Actors."
            effect="blur"
            delay={0.25}
            style={{ color: C.green }}
          />
        </Title>
        <Stagger
          at={1}
          gap={0.05}
          style={{
            marginTop: 56,
            display: 'grid',
            gap: 18,
            fontFamily: theme.mono,
            fontSize: 28,
            color: C.muted,
          }}
        >
          <div>
            <span style={{ color: C.green }}>→</span> every Instance has its own
            Scope
          </div>
          <div>
            <span style={{ color: C.green }}>→</span> a Message touches only its
            path
          </div>
          <div>
            <span style={{ color: C.green }}>→</span> the Runtime follows,
            changing what differs
          </div>
        </Stagger>
      </Frame>
    </>
  );
}

export default slide({
  title: 'The tree, alive',
  notes:
    'This is the same tree, running. The pulses are Messages moving between Actors and the Snapshot. One mailbox, so there is never a race between two updates. Press: each Instance has its own Scope, a Message touches only the path it changes, and the Runtime follows each new Snapshot, stopping and starting only what differs. That is why this stays fast when the tree is large.',
  steps: 1,
  transition: 'blur',
  render: () => (
    <>
      <Backdrop x="70%" y="50%" glow={0.14} />
      <Alive />
    </>
  ),
});
