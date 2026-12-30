import type { Block, Pose, Shot } from '@kestack/film-toolkit';
import type { Film } from '@kestack/film-toolkit';
import type { Shape } from './now.ts';
import { mix, span } from './time.ts';

type Studio = Parameters<Film['write']>[0];

export interface View extends Partial<Omit<Shot, 'wide'>> {
  readonly at: number;
  readonly wide: number;
  readonly tall: number;
}

export type Put = (
  name: string,
  block: Block,
  pose: (t: number) => Partial<Pose>,
) => void;

const TURNS = { from: -28, to: 22, by: 8 };

export const turnAt = (t: number) =>
  mix(TURNS.from, TURNS.to, span(t, 0, TURNS.by));

export const setUp = (
  { add, camera }: Studio,
  shape: Shape,
): {
  readonly put: Put;
  readonly look: (views: readonly View[]) => void;
} => ({
  put: (name, block, pose) => {
    add(name, block, [0, 0, 0]).pose(pose);
  },
  look: (views) => {
    camera.fly(
      ...views.map(({ wide, tall, ...view }) => ({
        ...view,
        wide: shape === 'tall' ? tall : wide,
      })),
    );
  },
});
