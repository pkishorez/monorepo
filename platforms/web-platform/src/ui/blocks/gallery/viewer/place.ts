/*
 * Where an item sits in the gallery, as plain numbers. An item is laid
 * out once, at its base size, in the middle of the area the gallery
 * leaves free, and only ever moved from there by a transform: scaled,
 * turned and shifted. Every gesture, button and flight changes the same
 * four numbers, and these are the rules they are kept to.
 */

export type Size = { readonly w: number; readonly h: number };
export type Point = { readonly x: number; readonly y: number };
/** A box on the screen, in viewport px. */
export type Box = Size & Point;

/**
 * Where an item is: its scale from its base size, its turn in degrees,
 * and how far its centre is from the area's centre, in px.
 */
export type Place = {
  readonly scale: number;
  readonly turn: number;
  readonly x: number;
  readonly y: number;
};

/** As far in as an item zooms: eight times its fitted size. */
export const MAX_ZOOM = 8;

export const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

/** A quarter turn on its side swaps width and height. */
const turned = (size: Size, turn: number): Size =>
  Math.abs(Math.round(turn / 90)) % 2 === 1 ? { w: size.h, h: size.w } : size;

/** The scale at which `base`, turned by `turn`, just fits inside `area`. */
export const fitScale = (base: Size, area: Size, turn = 0): number => {
  const size = turned(base, turn);
  return Math.min(area.w / size.w, area.h / size.h);
};

/** Fitted in the middle of the area, turned by `turn`. */
export const fitted = (base: Size, area: Size, turn = 0): Place => ({
  scale: fitScale(base, area, turn),
  turn,
  x: 0,
  y: 0,
});

/** Zoomed in past its fitted size, by more than a rounding error. */
export const isZoomed = (place: Place, base: Size, area: Size): boolean =>
  place.scale > fitScale(base, area, place.turn) * 1.01;

/** Anywhere but fitted, upright, in the middle: what Reset undoes. */
export const isMoved = (place: Place, base: Size, area: Size): boolean =>
  Math.abs(place.scale / fitScale(base, area) - 1) > 0.01 ||
  Math.abs(place.x) > 0.5 ||
  Math.abs(place.y) > 0.5 ||
  Math.round(place.turn / 90) % 4 !== 0;

/**
 * How far it can move each way from the middle, at its scale, before an
 * edge comes inside the area: nothing along a side where it fits.
 */
export const room = (place: Place, base: Size, area: Size): Point => {
  const size = turned(base, place.turn);
  return {
    x: Math.max(0, (size.w * place.scale - area.w) / 2),
    y: Math.max(0, (size.h * place.scale - area.h) / 2),
  };
};

/**
 * Where it settles once let go: turned to the nearest quarter, between
 * fitted and `MAX_ZOOM` times that, and moved no further than its room.
 */
export const settled = (place: Place, base: Size, area: Size): Place => {
  const turn = Math.round(place.turn / 90) * 90;
  const fit = fitScale(base, area, turn);
  const scale = clamp(place.scale, fit, fit * MAX_ZOOM);
  const free = room({ ...place, scale, turn }, base, area);
  return {
    scale,
    turn,
    x: clamp(place.x, -free.x, free.x),
    y: clamp(place.y, -free.y, free.y),
  };
};

/**
 * Scaled by `ratio` and turned by `degrees` about `pivot`, a point offset
 * from the area's centre, which then moves to `to`: what two fingers do,
 * keeping the spot between them under them.
 */
export const about = (
  from: Place,
  ratio: number,
  degrees: number,
  pivot: Point,
  to: Point = pivot,
): Place => {
  const angle = (degrees * Math.PI) / 180;
  const dx = from.x - pivot.x;
  const dy = from.y - pivot.y;
  return {
    scale: from.scale * ratio,
    turn: from.turn + degrees,
    x: to.x + ratio * (dx * Math.cos(angle) - dy * Math.sin(angle)),
    y: to.y + ratio * (dx * Math.sin(angle) + dy * Math.cos(angle)),
  };
};

/** A value pulled past `low` or `high` moves a third as far as the pull. */
export const rubber = (value: number, low: number, high: number): number =>
  value < low
    ? low - (low - value) / 3
    : value > high
      ? high + (value - high) / 3
      : value;

/**
 * Where an item sits to look exactly like `box` on the page: covering
 * it, as an image cropped to fill does, and the crop, in base px from
 * each side, that shows only what the box shows. Something laid out at
 * the box's own size covers it at scale 1, with no crop.
 */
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

/** The largest size of `natural`'s shape that fits inside `area`. */
export const contain = (natural: Size, area: Size): Size => {
  const scale = Math.min(area.w / natural.w, area.h / natural.h);
  return { w: natural.w * scale, h: natural.h * scale };
};

/**
 * An item lifted by a finger, `down` px below where it was taken: it
 * shrinks to half its size over the area's height, and the backdrop is
 * gone by two fifths of it. Lifted up, it neither shrinks nor fades.
 */
export const lifted = (
  down: number,
  height: number,
): { readonly shrink: number; readonly backdrop: number } => ({
  shrink: 1 - clamp(down / height, 0, 1) / 2,
  backdrop: 1 - clamp(down / (height * 0.4), 0, 1),
});
