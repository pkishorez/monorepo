import type { PlacedBlock } from '../moves/index.ts';
import type { Shot } from './camera.ts';

const radians = (degrees: number) => (degrees * Math.PI) / 180;

export const fit = (
  blocks: readonly PlacedBlock[],
  t: number,
  share: number,
  { turn, tilt }: Shot,
  ratio: number,
) => {
  const boxes = blocks.map((placed) => {
    const { x, y, z } = placed.at(t);
    const [w, h, d] = placed.block.size;
    return {
      from: [x - w / 2, y, z - d / 2],
      to: [x + w / 2, y + h, z + d / 2],
    };
  });
  const sides = ([0, 1, 2] as const).map((side) => {
    const from = Math.min(...boxes.map((box) => box.from[side] ?? 0));
    const to = Math.max(...boxes.map((box) => box.to[side] ?? 0));
    return { long: to - from, middle: (from + to) / 2 };
  });
  const [x, y, z] = sides as [Side, Side, Side];
  const [sin, cos] = [Math.sin(radians(turn)), Math.cos(radians(turn))];
  const across = x.long * Math.abs(cos) + z.long * Math.abs(sin);
  const deep = x.long * Math.abs(sin) + z.long * Math.abs(cos);
  const tall =
    y.long * Math.cos(radians(tilt)) + deep * Math.sin(radians(tilt));
  return {
    x: x.middle,
    y: y.middle,
    z: z.middle,
    wide:
      Math.max(across / (share + 0.08), (tall * ratio) / share) + deep * 0.28,
  };
};

interface Side {
  readonly long: number;
  readonly middle: number;
}
