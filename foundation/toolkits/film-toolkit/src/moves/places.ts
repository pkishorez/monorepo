import type { Block } from '../blocks/index.ts';
import type { Body, Vec3 } from './body.ts';

interface Near {
  readonly on?: Body;
  readonly where: (mine: Block, t: number) => Vec3;
}

interface Placed {
  readonly body: Body;
}

export type Spot = readonly [number, number] | Vec3 | Near;

const isNear = (spot: Spot): spot is Near => 'where' in spot;

export const placeAt = (spot: Spot, block: Block, t: number): Vec3 => {
  if (isNear(spot)) return spot.where(block, t);
  return spot.length === 2 ? [spot[0], 0, spot[1]] : spot;
};

export const supportAt = (spot: Spot) => (isNear(spot) ? spot.on : undefined);

const beside = ({ body }: Placed, side: -1 | 1, gap: number): Spot => ({
  where: (mine, t) => {
    const { x, y, z } = body.at(t);
    const away = body.block.size[0] / 2 + gap + mine.size[0] / 2;
    return [x + side * away, y, z];
  },
});

export const leftOf = (block: Placed, gap = 0.8) => beside(block, -1, gap);
export const rightOf = (block: Placed, gap = 0.8) => beside(block, 1, gap);

export const onTopOf = ({ body }: Placed): Spot => ({
  on: body,
  where: (_, t) => {
    const { x, y, z } = body.at(t);
    return [x, y + body.block.size[1], z];
  },
});
