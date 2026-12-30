import type { Block, Pose, Shot } from '@kestack/film-toolkit';
import type { Film } from '@kestack/film-toolkit';
import type { Shape } from './now.ts';
import { mix, span } from './time.ts';

type Studio = Parameters<Film['write']>[0];

export interface View extends Partial<Omit<Shot, 'wide'>> {
  readonly at: number;
  readonly wide: number;
  readonly tall: number;
  readonly lift?: number;
  readonly tallTurn?: number;
}

export type Put = (
  name: string,
  block: Block,
  pose: (t: number) => Partial<Pose>,
) => void;

const TURNS = { from: -28, to: 22, by: 8 };

export const turnAt = (t: number) =>
  mix(TURNS.from, TURNS.to, span(t, 0, TURNS.by));

export const facing =
  (put: Put): Put =>
  (name, block, pose) => {
    put(name, block, (t) => {
      const { x = 0, z = 0, turn = 0, ...rest } = pose(t);
      const more = turnAt(t) - TURNS.to;
      const angle = (more * Math.PI) / 180;
      return {
        ...rest,
        x: x * Math.cos(angle) + z * Math.sin(angle),
        z: z * Math.cos(angle) - x * Math.sin(angle),
        turn: turn + more,
      };
    });
  };

const RATIO = { wide: 1.6, tall: 0.48 };

const raised = (
  {
    x = 0,
    y = 0,
    z = 0,
    turn: wideTurn = 0,
    tallTurn = wideTurn,
    tilt = 0,
    lift = 0.1,
    wide,
    tall,
    ...view
  }: View,
  shape: Shape,
) => {
  const turn = shape === 'tall' ? tallTurn : wideTurn;
  const seen = shape === 'tall' ? tall : wide;
  const down = (seen / RATIO[shape]) * (shape === 'tall' ? lift * 0.5 : lift);
  const [a, b] = [(turn * Math.PI) / 180, (tilt * Math.PI) / 180];
  return {
    ...view,
    turn,
    tilt,
    wide: seen,
    x: x + down * Math.sin(b) * Math.sin(a),
    y: y - down * Math.cos(b),
    z: z + down * Math.sin(b) * Math.cos(a),
  };
};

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
    camera.fly(...views.map((view) => raised(view, shape)));
  },
});
