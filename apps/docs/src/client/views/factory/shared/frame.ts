import type { Shot } from '@kestack/film-toolkit';
import type { Shape } from './now.ts';
import { mix, span } from './time.ts';

const WIDE = { ratio: 1.6, closest: 0.78, most: 1900, lift: 0.1 };
const TALL = { ratio: 0.46, closest: 0.92, square: 1.2, most: 1100 };

const roomIn = (shape: Shape, width: number, height: number) => {
  const ratio = width / height;
  return shape === 'wide'
    ? Math.max(ratio / WIDE.ratio, WIDE.closest, width / WIDE.most)
    : Math.max(
        mix(TALL.closest, TALL.square, span(ratio, TALL.ratio, 1)),
        width / TALL.most,
      );
};

export const framed = (
  shot: Shot,
  shape: Shape,
  { width, height }: { readonly width: number; readonly height: number },
): Shot => {
  const wide = shot.wide * roomIn(shape, width, height);
  const ratio = width / height;
  const lift = WIDE.lift * mix(0.5, 1, span(ratio, TALL.ratio, 1));
  const down = (wide / ratio) * lift;
  const [turn, tilt] = [shot.turn, shot.tilt].map(
    (angle) => (angle * Math.PI) / 180,
  ) as [number, number];
  return {
    ...shot,
    wide,
    x: shot.x + down * Math.sin(tilt) * Math.sin(turn),
    y: shot.y - down * Math.cos(tilt),
    z: shot.z + down * Math.sin(tilt) * Math.cos(turn),
  };
};
