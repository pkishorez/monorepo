import {
  Bloom,
  ParticleMorph,
  PointerLight,
  World,
  forms,
  seeded,
  type Form,
} from '@slides/kit';

/** A branching tree growing up from the floor: the DOM, as a living thing. */
const tree = (): Form => {
  const random = seeded(11);
  const segments: Array<{
    from: [number, number, number];
    to: [number, number, number];
    depth: number;
  }> = [];
  const grow = (
    from: [number, number, number],
    direction: [number, number, number],
    length: number,
    depth: number,
  ) => {
    const to: [number, number, number] = [
      from[0] + direction[0] * length,
      from[1] + direction[1] * length,
      from[2] + direction[2] * length,
    ];
    segments.push({ from, to, depth });
    if (depth >= 8) return;
    for (let child = 0; child < 2; child += 1) {
      const turn = (random() - 0.5) * 1.4 + (child === 0 ? -0.5 : 0.5);
      const lean = (random() - 0.5) * 1.2;
      const next: [number, number, number] = [
        direction[0] + Math.sin(turn) * 0.7,
        direction[1] * 0.85 + 0.2,
        direction[2] + Math.sin(lean) * 0.7,
      ];
      const size = Math.hypot(...next);
      grow(
        to,
        [next[0] / size, next[1] / size, next[2] / size],
        length * 0.74,
        depth + 1,
      );
    }
  };
  grow([0, -4.2, 0], [0, 1, 0], 2.4, 0);
  return forms.points((_, __, rand) => {
    const segment = segments[Math.floor(rand() * segments.length)]!;
    const along = rand();
    const fuzz = 0.03 + segment.depth * 0.012;
    return [
      segment.from[0] +
        (segment.to[0] - segment.from[0]) * along +
        (rand() - 0.5) * fuzz,
      segment.from[1] +
        (segment.to[1] - segment.from[1]) * along +
        (rand() - 0.5) * fuzz,
      segment.from[2] +
        (segment.to[2] - segment.from[2]) * along +
        (rand() - 0.5) * fuzz,
      segment.depth / 8,
    ];
  }, 12);
};

/** Four stacked layers, each with a few denser boxes on it: what the compositor holds. */
const layers = (): Form =>
  forms.points((index, _, random) => {
    const layer = index % 4;
    const boxes = [
      [-1.6, 0.6, 1.6, 1.2],
      [1.4, -0.4, 2.2, 1.6],
      [-0.4, -1.1, 3.2, 0.5],
      [0.9, 1.0, 1.1, 0.8],
    ] as const;
    const inBox = random() < 0.55;
    const [bx, by, bw, bh] = boxes[(layer + Math.floor(random() * 2)) % 4]!;
    const x = inBox ? bx + (random() - 0.5) * bw : (random() - 0.5) * 6.4;
    const y = inBox ? by + (random() - 0.5) * bh : (random() - 0.5) * 3.6;
    return [x, y, (layer - 1.5) * 1.5, layer / 3];
  }, 13);

export const shapes = {
  dust: forms.cloud({ radius: 15, squash: 0.55 }),
  tree: tree(),
  grid: forms.grid({ width: 15, depth: 9, lines: true }),
  star: forms.sphere({ radius: 2.3, shell: 0.1 }),
  layers: layers(),
  budget: forms.text('16.6 ms', {
    font: 'italic 400 240px "Instrument Serif"',
    width: 11,
    depth: 0.5,
  }),
  galaxy: forms.galaxy({ radius: 10, arms: 4, twist: 0.9 }),
};

export function GenesisWorld() {
  return (
    <World parallax={0.05}>
      <ParticleMorph
        forms={shapes}
        count={42000}
        size={0.055}
        reach={1.8}
        push={0.5}
        spread={0.5}
      />
      <PointerLight orb lift={0.5} intensity={0} />
      <Bloom strength={1} radius={0.7} threshold={0.08} />
    </World>
  );
}
