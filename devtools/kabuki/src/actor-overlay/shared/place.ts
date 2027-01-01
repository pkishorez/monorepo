import type { Place } from './kept.ts';

export const BUTTON = 48;

export const PLACE: Place = { x: 1, y: 0.7 };

const share = (at: number, room: number): number =>
  room <= 0 ? 0 : Math.min(Math.max(at / room, 0), 1);

export const placeWithin = (
  left: number,
  top: number,
  room: { readonly width: number; readonly height: number },
): Place => ({
  x: share(left, room.width - BUTTON),
  y: share(top, room.height - BUTTON),
});

const GAP = 8;

const CARD = 'var(--card-width)';

const TALLEST = '40rem';

export const besideButton = ({ x, y }: Place) => {
  const above = `${y} * (100% - ${BUTTON}px)`;
  const across = {
    width: CARD,
    left: `calc(${x} * (100% - ${CARD}))`,
  };
  return y < 0.5
    ? {
        ...across,
        top: `calc(${above} + ${BUTTON + GAP}px)`,
        height: `min(${TALLEST}, 100% - ${above} - ${BUTTON + GAP}px)`,
      }
    : {
        ...across,
        bottom: `calc(100% - ${above} + ${GAP}px)`,
        height: `min(${TALLEST}, ${above} - ${GAP}px)`,
      };
};
