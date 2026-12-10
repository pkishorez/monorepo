import { describe, expect, it } from 'vitest';
import { clampCrop, inPoints, placed } from '../logic/shared/index.ts';

const window = { width: 1200, height: 800 };

describe('Fit in a frame', () => {
  it('keeps the slides size by default, with the whole window inside', () => {
    const at = placed(window, undefined);
    expect(at).toMatchObject({ mode: 'frame', stage: null, cropped: false });
    expect(at.crop).toEqual({ x: 0, y: 0, ...window });
  });

  it('uses a preset frame when one is picked', () => {
    const at = placed(window, { mode: 'frame', width: 1280, height: 720 });
    expect(at.stage).toEqual({ width: 1280, height: 720 });
  });
});

describe('Match the window', () => {
  it('sizes the Stage to the window at its real size', () => {
    const at = placed(window, { mode: 'window' });
    expect(at.stage).toEqual(window);
    expect(at.zoom).toBe(1);
  });

  it('shrinks a huge window to a sensible size until told otherwise', () => {
    const at = placed({ width: 3200, height: 2000 }, { mode: 'window' });
    expect(at.stage).toEqual({ width: 1600, height: 1000 });
  });

  it('shrinks the Stage to the cropped part, scaled by Size', () => {
    const crop = { x: 100, y: 50, width: 600, height: 400 };
    const at = placed(window, { mode: 'window', crop, zoom: 1.5 });
    expect(at.cropped).toBe(true);
    expect(at.stage).toEqual({ width: 900, height: 600 });
  });

  it('shrinks the Stage when a big window is cropped', () => {
    const big = { width: 3200, height: 2000 };
    const crop = { x: 0, y: 0, width: 1600, height: 1000 };
    const at = placed(big, { mode: 'window', crop });
    expect(at.stage).toEqual({ width: 800, height: 500 });
  });

  it('keeps a crop inside the window, even after the window shrinks', () => {
    expect(
      clampCrop(window, { x: 1000, y: -20, width: 600, height: 2000 }),
    ).toEqual({ x: 600, y: 0, width: 600, height: 800 });
  });

  it('counts a Retina capture in points', () => {
    expect(inPoints({ width: 2400, height: 1600 }, 2)).toEqual(window);
  });
});
