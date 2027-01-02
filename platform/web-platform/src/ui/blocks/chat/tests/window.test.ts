import { describe, expect, it } from 'vitest';
import { guessOf, nextSpan, spanOf, topsOf } from '../transcript/window.ts';

const keys = Array.from({ length: 10 }, (_, i) => `k${i}`);

describe('guessOf', () => {
  it('is the mean of the heights measured, or the fallback with none', () => {
    expect(guessOf(new Map(), 160)).toBe(160);
    expect(
      guessOf(
        new Map([
          ['a', 100],
          ['b', 300],
        ]),
        160,
      ),
    ).toBe(200);
  });
});

describe('topsOf', () => {
  it('adds measured heights, and the guess for the rest', () => {
    const tops = topsOf(['a', 'b', 'c'], new Map([['b', 50]]), 100);
    expect([...tops]).toEqual([0, 100, 150, 250]);
  });
});

describe('spanOf', () => {
  const tops = topsOf(keys, new Map(), 100);

  it('is the items that meet the band, within the list', () => {
    const bands = [
      { top: 150, bottom: 420 },
      { top: 0, bottom: 300 },
      { top: -500, bottom: 50 },
      { top: 950, bottom: 5000 },
    ];
    expect(bands.map((band) => ({ ...band, ...spanOf(tops, band) }))).toEqual([
      { top: 150, bottom: 420, from: 1, to: 4 },
      { top: 0, bottom: 300, from: 0, to: 2 },
      { top: -500, bottom: 50, from: 0, to: 0 },
      { top: 950, bottom: 5000, from: 9, to: 9 },
    ]);
  });

  it('is nothing for an empty list', () => {
    expect(spanOf(topsOf([], new Map(), 100), { top: 0, bottom: 10 })).toBe(
      null,
    );
  });
});

describe('nextSpan', () => {
  const tops = topsOf(
    Array.from({ length: 100 }, (_, i) => `k${i}`),
    new Map(),
    100,
  );
  const view = { top: 5000, bottom: 5500 };

  it('draws the view, as much again on either side, and one above', () => {
    expect(nextSpan(tops, null, view, 500)).toEqual({ from: 44, to: 59 });
  });

  it('keeps what is drawn while it holds the view and isn’t too much', () => {
    const drawn = { from: 44, to: 60 };
    expect(nextSpan(tops, drawn, view, 500)).toBe(drawn);
  });

  it('draws anew once the view nears an end of what is drawn, or that reaches too far', () => {
    for (const drawn of [
      { from: 44, to: 56 },
      { from: 20, to: 59 },
    ])
      expect(
        nextSpan(tops, drawn, view, 500),
        `drawn ${drawn.from} to ${drawn.to}`,
      ).toEqual({ from: 44, to: 59 });
  });
});
