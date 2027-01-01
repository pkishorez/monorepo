import type { Place } from './kept.ts';

export const BUTTON = 48;

export const PLACE: Place = { x: 1, y: 0.5 };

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

const CARD = { width: '26rem', height: 'min(40rem, 100%)' };

export const cardAt = ({ x, y }: Place) => ({
  ...CARD,
  left: `calc(${x} * (100% - ${CARD.width}))`,
  top: `calc(${y} * (100% - ${CARD.height}))`,
});

const GAP = 8;

export const isBelow = ({ y }: Place): boolean => y < 0.5;

export const besideAt = (place: Place) => {
  const { x, y } = place;
  const top = `${y} * (100% - ${BUTTON}px)`;
  return {
    left: `${x * 100}%`,
    transform: `translateX(${-x * 100}%)`,
    ...(isBelow(place)
      ? {
          top: `calc(${top} + ${BUTTON + GAP}px)`,
          maxHeight: `calc(100% - ${top} - ${BUTTON + GAP}px)`,
        }
      : {
          bottom: `calc(100% - ${top} + ${GAP}px)`,
          maxHeight: `calc(${top} - ${GAP}px)`,
        }),
  };
};
