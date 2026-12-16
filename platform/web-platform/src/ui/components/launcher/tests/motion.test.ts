import { describe, expect, it } from 'vitest';
import {
  awayOf,
  clipOf,
  type Geometry,
  settleOf,
  sheetOf,
  topOf,
  WIDTH,
  widthIn,
} from '../motion.ts';

const GEOMETRY: Geometry = {
  width: 1000,
  height: 800,
  side: { left: 580, top: 0, right: 1000, bottom: 800 },
  full: { left: 0, top: 0, right: 1000, bottom: 800 },
  radius: 16,
};

const TALL = 800;

describe('the Launcher’s motion', () => {
  it('clips to the side panel, and to the whole window grown', () => {
    expect(clipOf(GEOMETRY, 0)).toBe('inset(0px 0px 0px 580px round 16px)');
    expect(clipOf(GEOMETRY, 1)).toBe('inset(0px 0px 0px 0px round 16px)');
  });

  it('slides the panel just past the window’s right edge to close it', () => {
    expect(awayOf(GEOMETRY, 0)).toBe(444);
    expect(awayOf(GEOMETRY, 1)).toBe(1024);
  });

  it('rests a sheet at half the page or the whole of it', () => {
    expect(topOf('half', TALL)).toBe(400);
    expect(topOf('full', TALL)).toBe(0);
  });

  it('moves only the top edge between half and full, and the whole sheet below half', () => {
    expect(sheetOf(200, TALL, 400)).toMatchObject({
      drop: 0,
      edge: 200,
      lift: -200,
    });
    expect(sheetOf(100, TALL, 0)).toMatchObject({
      drop: 0,
      edge: 100,
      lift: 100,
    });
    expect(sheetOf(600, TALL, 400)).toMatchObject({
      drop: 200,
      edge: 400,
      dim: 0.5,
    });
  });

  it('settles where its momentum carries it', () => {
    expect(settleOf(380, 0, 'half', TALL)).toBe('half');
    expect(settleOf(150, 0, 'half', TALL)).toBe('full');
    expect(settleOf(20, -600, 'half', TALL)).toBe('full');
    expect(settleOf(30, 600, 'full', TALL)).toBe('half');
    expect(settleOf(420, 600, 'half', TALL)).toBe('closed');
    expect(settleOf(480, 0, 'half', TALL)).toBe('half');
    expect(settleOf(560, 0, 'half', TALL)).toBe('closed');
  });

  it('keeps the width between its least and most, leaving room for the page', () => {
    expect(widthIn(100, 1400)).toBe(WIDTH.least);
    expect(widthIn(5000, 1400)).toBe(WIDTH.most);
    expect(widthIn(900, 900)).toBe(900 - WIDTH.room);
  });
});
