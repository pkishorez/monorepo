import { describe, expect, it } from 'vitest';
import { fitted, resized, type Held } from '../shared/index.js';

const start = { width: 600, height: 800 };
const room = { width: 1000, height: 900 };
const drag = (held: Held, dx: number, dy: number) =>
  resized({ start, held, dx, dy, room });

describe('resized', () => {
  it('moves the held edge with the pointer, and the other edge as far, as the window is centred', () => {
    expect(drag('e', 10, 0)).toEqual({ width: 620, height: 800 });
    expect(drag('w', 10, 0)).toEqual({ width: 580, height: 800 });
    expect(drag('s', 0, 10)).toEqual({ width: 600, height: 820 });
    expect(drag('n', 0, 10)).toEqual({ width: 600, height: 780 });
  });

  it('moves both axes from a corner', () => {
    expect(drag('se', 10, 10)).toEqual({ width: 620, height: 820 });
    expect(drag('nw', 10, 10)).toEqual({ width: 580, height: 780 });
    expect(drag('ne', 10, 10)).toEqual({ width: 620, height: 780 });
    expect(drag('sw', 10, 10)).toEqual({ width: 580, height: 820 });
  });

  it('leaves the other axis as it was from an edge', () => {
    expect(drag('e', 10, 300)).toEqual({ width: 620, height: 800 });
    expect(drag('n', 300, 10)).toEqual({ width: 600, height: 780 });
  });

  it('stops at the smallest size, and never grows back from the other side', () => {
    for (const dx of [140, 200, 1000, 5000])
      expect(drag('w', dx, 0).width).toBe(320);
    for (const dy of [160, 400, 5000])
      expect(drag('n', 0, dy).height).toBe(480);
    expect(drag('nw', 5000, 5000)).toEqual({ width: 320, height: 480 });
  });

  it('stops at the column, however far past it the pointer goes', () => {
    expect(drag('e', 5000, 0).width).toBe(1000);
    expect(drag('w', -5000, 0).width).toBe(1000);
    expect(drag('se', 5000, 5000)).toEqual({ width: 1000, height: 900 });
  });

  it('is the column when the column is smaller than the smallest size', () => {
    expect(
      resized({
        start: { width: 300, height: 400 },
        held: 'e',
        dx: -50,
        dy: 0,
        room: { width: 300, height: 400 },
      }),
    ).toEqual({ width: 300, height: 400 });
  });
});

describe('fitted', () => {
  it('is a size made no bigger than the column', () => {
    expect(fitted({ width: 1280, height: 848 }, room)).toEqual({
      width: 1000,
      height: 848,
    });
  });
});
