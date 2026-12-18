import { placesOf } from '@kestack/kabuki/app';
import type { Box, Place } from '@kestack/kabuki/app/types';

const seen = ({ width, height }: Box) => width > 0 && height > 0;

export const boxOf = (place: Place): Box | undefined => {
  const boxes = place.boxes().filter(seen);
  if (boxes.length === 0) return undefined;
  const x = Math.min(...boxes.map((box) => box.x));
  const y = Math.min(...boxes.map((box) => box.y));
  return {
    x,
    y,
    width: Math.max(...boxes.map((box) => box.x + box.width)) - x,
    height: Math.max(...boxes.map((box) => box.y + box.height)) - y,
  };
};

export const drawnAt = (instance: object | undefined) =>
  instance === undefined
    ? []
    : placesOf(instance).flatMap((place) => {
        const box = boxOf(place);
        return box ? [{ place, box }] : [];
      });
