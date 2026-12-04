import { describe, expect, it } from 'vitest';
import {
  MAX_ZOOM,
  about,
  contain,
  cover,
  fitScale,
  fitted,
  isMoved,
  isZoomed,
  lifted,
  room,
  rubber,
  settled,
} from '../viewer/place.ts';

/*
 * Where an item sits in the gallery: fitted inside the area, kept within
 * its zoom and its edges once let go, turned in quarters, and placed over
 * its box on the page for the flights out and home.
 */

const area = { w: 400, h: 800 };
const wide = { w: 200, h: 100 };

describe('fitting', () => {
  it('fits an item to the narrower side of the area', () => {
    expect(fitScale(wide, area)).toBe(2);
    expect(fitted(wide, area)).toEqual({ scale: 2, turn: 0, x: 0, y: 0 });
  });

  it('fits a quarter-turned item by its turned size', () => {
    expect(fitScale(wide, area, 90)).toBe(4);
    expect(fitScale(wide, area, -270)).toBe(4);
    expect(fitScale(wide, area, 180)).toBe(2);
  });

  it('fits a picture of any shape inside the area at its own shape', () => {
    const size = contain({ w: 3000, h: 2000 }, area);
    expect(size.w).toBe(400);
    expect(size.h).toBeCloseTo(266.667);
  });
});

describe('where it may rest', () => {
  it('is zoomed only past fitted', () => {
    expect(isZoomed(fitted(wide, area), wide, area)).toBe(false);
    expect(isZoomed({ ...fitted(wide, area), scale: 3 }, wide, area)).toBe(
      true,
    );
  });

  it('is moved when zoomed, shifted or turned', () => {
    const home = fitted(wide, area);
    expect(isMoved(home, wide, area)).toBe(false);
    expect(isMoved({ ...home, x: 4 }, wide, area)).toBe(true);
    expect(isMoved(fitted(wide, area, 90), wide, area)).toBe(true);
    expect(isMoved(fitted(wide, area, 360), wide, area)).toBe(false);
  });

  it('has room to move only along a side it overflows', () => {
    expect(room({ scale: 2, turn: 0, x: 0, y: 0 }, wide, area)).toEqual({
      x: 0,
      y: 0,
    });
    // 4x: 800 by 400 in a 400 by 800 area.
    expect(room({ scale: 4, turn: 0, x: 0, y: 0 }, wide, area)).toEqual({
      x: 200,
      y: 0,
    });
  });

  it('settles between fitted and the furthest zoom, within its room, on a quarter turn', () => {
    expect(settled({ scale: 1, turn: 0, x: 50, y: 50 }, wide, area)).toEqual({
      scale: 2,
      turn: 0,
      x: 0,
      y: 0,
    });
    expect(
      settled({ scale: 100, turn: 0, x: 9999, y: 0 }, wide, area).scale,
    ).toBe(2 * MAX_ZOOM);
    expect(settled({ scale: 4, turn: 0, x: 500, y: 90 }, wide, area)).toEqual({
      scale: 4,
      turn: 0,
      x: 200,
      y: 0,
    });
    expect(settled({ scale: 2, turn: 70, x: 0, y: 0 }, wide, area)).toEqual({
      scale: 4,
      turn: 90,
      x: 0,
      y: 0,
    });
  });
});

describe('two fingers', () => {
  it('keeps the spot between them under them as they zoom', () => {
    const from = { scale: 1, turn: 0, x: 0, y: 0 };
    // Zoomed 2x about a point 100px right of the centre: the centre moves 100px left.
    expect(about(from, 2, 0, { x: 100, y: 0 })).toEqual({
      scale: 2,
      turn: 0,
      x: -100,
      y: 0,
    });
  });

  it('turns about the spot between them, and carries it where they go', () => {
    const turned = about(
      { scale: 1, turn: 0, x: 0, y: 0 },
      1,
      90,
      { x: 100, y: 0 },
      { x: 120, y: 10 },
    );
    expect(turned.turn).toBe(90);
    expect(turned.x).toBeCloseTo(120);
    expect(turned.y).toBeCloseTo(-90);
  });

  it('gives a third as much past either limit', () => {
    expect(rubber(5, 0, 10)).toBe(5);
    expect(rubber(16, 0, 10)).toBe(12);
    expect(rubber(-6, 0, 10)).toBe(-2);
  });
});

describe('over its place on the page', () => {
  it('covers a box of its own size at scale 1, uncropped', () => {
    const box = { x: 20, y: 40, w: 200, h: 100 };
    expect(cover(box, wide, { x: 200, y: 400 })).toEqual({
      place: { scale: 1, turn: 0, x: -80, y: -310 },
      crop: { x: 0, y: 0 },
    });
  });

  it('covers a square thumbnail of a wide picture, cropped to the square', () => {
    const box = { x: 0, y: 0, w: 50, h: 50 };
    const { place, crop } = cover(box, wide, { x: 25, y: 25 });
    expect(place.scale).toBe(0.5);
    expect(place.x).toBe(0);
    // 200 wide at half size is 100: 25px of base cut from each side shows 50.
    expect(crop).toEqual({ x: 50, y: 0 });
  });
});

describe('lifted by a finger', () => {
  it('shrinks and fades the backdrop as it goes down, and neither going up', () => {
    expect(lifted(0, 800)).toEqual({ shrink: 1, backdrop: 1 });
    expect(lifted(400, 800)).toEqual({ shrink: 0.75, backdrop: 0 });
    expect(lifted(160, 800).backdrop).toBeCloseTo(0.5);
    expect(lifted(-200, 800)).toEqual({ shrink: 1, backdrop: 1 });
  });
});
