import { describe, expect, it } from 'vitest';
import {
  awayOf,
  clipOf,
  dimOf,
  type Geometry,
  swipedAway,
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

describe('the Launcher’s motion', () => {
  it('clips to the side panel, and to the whole window grown', () => {
    expect(clipOf(GEOMETRY, 0)).toBe('inset(0px 0px 0px 580px round 16px)');
    expect(clipOf(GEOMETRY, 1)).toBe('inset(0px 0px 0px 0px round 16px)');
  });

  it('slides the panel just past the window’s right edge to close it', () => {
    expect(awayOf(GEOMETRY, 0)).toBe(444);
    expect(awayOf(GEOMETRY, 1)).toBe(1024);
  });

  it('closes on a swipe right past a third of the screen, or a flick', () => {
    expect(swipedAway(100, 0, 400)).toBe(false);
    expect(swipedAway(160, 0, 400)).toBe(true);
    expect(swipedAway(40, 600, 400)).toBe(true);
    expect(swipedAway(300, -600, 400)).toBe(false);
  });

  it('dims the page less as the panel slides away', () => {
    expect(dimOf(0, 400)).toBe(1);
    expect(dimOf(200, 400)).toBe(0.5);
    expect(dimOf(500, 400)).toBe(0);
  });

  it('keeps the width between its least and most, leaving room for the page', () => {
    expect(widthIn(100, 1400)).toBe(WIDTH.least);
    expect(widthIn(5000, 1400)).toBe(WIDTH.most);
    expect(widthIn(900, 900)).toBe(900 - WIDTH.room);
  });
});
