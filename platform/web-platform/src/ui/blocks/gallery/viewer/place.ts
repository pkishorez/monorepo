export type Size = { readonly w: number; readonly h: number };
export type Point = { readonly x: number; readonly y: number };
export type Box = Size & Point;

export type Place = {
  readonly scale: number;
  readonly turn: number;
  readonly x: number;
  readonly y: number;
};

export const MAX_ZOOM = 8;

export const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

const turned = (size: Size, turn: number): Size =>
  Math.abs(turn / 90) % 2 === 1 ? { w: size.h, h: size.w } : size;

export const fitScale = (base: Size, area: Size, turn = 0): number => {
  const size = turned(base, turn);
  return Math.min(area.w / size.w, area.h / size.h);
};

export const fitted = (base: Size, area: Size, turn = 0): Place => ({
  scale: fitScale(base, area, turn),
  turn,
  x: 0,
  y: 0,
});

export const isZoomed = (place: Place, base: Size, area: Size): boolean =>
  place.scale > fitScale(base, area, place.turn) * 1.01;

export const isMoved = (place: Place, base: Size, area: Size): boolean =>
  Math.abs(place.scale / fitScale(base, area) - 1) > 0.01 ||
  Math.abs(place.x) > 0.5 ||
  Math.abs(place.y) > 0.5 ||
  place.turn % 360 !== 0;

export const room = (place: Place, base: Size, area: Size): Point => {
  const size = turned(base, place.turn);
  return {
    x: Math.max(0, (size.w * place.scale - area.w) / 2),
    y: Math.max(0, (size.h * place.scale - area.h) / 2),
  };
};

export const covers = (at: Point, place: Place, base: Size): boolean => {
  const size = turned(base, place.turn);
  return (
    Math.abs(at.x - place.x) <= (size.w * place.scale) / 2 &&
    Math.abs(at.y - place.y) <= (size.h * place.scale) / 2
  );
};

export const settled = (place: Place, base: Size, area: Size): Place => {
  const fit = fitScale(base, area, place.turn);
  const scale = clamp(place.scale, fit, fit * MAX_ZOOM);
  const free = room({ ...place, scale }, base, area);
  return {
    scale,
    turn: place.turn,
    x: clamp(place.x, -free.x, free.x),
    y: clamp(place.y, -free.y, free.y),
  };
};

export const about = (
  from: Place,
  ratio: number,
  pivot: Point,
  to: Point = pivot,
): Place => ({
  scale: from.scale * ratio,
  turn: from.turn,
  x: to.x + ratio * (from.x - pivot.x),
  y: to.y + ratio * (from.y - pivot.y),
});

export const rubber = (value: number, low: number, high: number): number =>
  value < low
    ? low - (low - value) / 3
    : value > high
      ? high + (value - high) / 3
      : value;

export const unrubber = (value: number, low: number, high: number): number =>
  value < low
    ? low - (low - value) * 3
    : value > high
      ? high + (value - high) * 3
      : value;

export const cover = (
  box: Box,
  base: Size,
  centre: Point,
): { readonly place: Place; readonly crop: Point } => {
  const scale = Math.max(box.w / base.w, box.h / base.h);
  return {
    place: {
      scale,
      turn: 0,
      x: box.x + box.w / 2 - centre.x,
      y: box.y + box.h / 2 - centre.y,
    },
    crop: {
      x: Math.max(0, (base.w - box.w / scale) / 2),
      y: Math.max(0, (base.h - box.h / scale) / 2),
    },
  };
};

export const contain = (natural: Size, area: Size): Size => {
  const scale = Math.min(area.w / natural.w, area.h / natural.h);
  return { w: natural.w * scale, h: natural.h * scale };
};

export const lifted = (
  down: number,
  height: number,
): { readonly shrink: number; readonly backdrop: number } => ({
  shrink: 1 - clamp(down / height, 0, 1) / 2,
  backdrop: 1 - clamp(down / (height * 0.4), 0, 1),
});
