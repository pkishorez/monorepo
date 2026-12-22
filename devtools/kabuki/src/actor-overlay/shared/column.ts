export const NARROWEST = 320;

export const WIDEST = 1600;

export const WIDTH = 400;

export const widthWithin = (width: number, most: number = WIDEST): number =>
  Math.round(Math.min(Math.max(width, NARROWEST), Math.max(most, NARROWEST)));
