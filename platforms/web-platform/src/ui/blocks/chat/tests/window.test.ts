import { describe, expect, it } from 'vitest';
import { guessOf, nextSpan, spanOf, topsOf } from '../transcript/window.ts';

/*
 * The numbers behind which items are drawn: where each starts, the guess
 * for those not measured, and the run that meets a band, kept while it
 * still holds the view.
 */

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

  it('is the items that meet the band', () => {
    expect(spanOf(tops, { top: 150, bottom: 420 })).toEqual({
      from: 1,
      to: 4,
    });
  });

  it('leaves out an item that starts at the band’s bottom', () => {
    expect(spanOf(tops, { top: 0, bottom: 300 })).toEqual({ from: 0, to: 2 });
  });

  it('keeps to the list past either end', () => {
    expect(spanOf(tops, { top: -500, bottom: 50 })).toEqual({
      from: 0,
      to: 0,
    });
    expect(spanOf(tops, { top: 950, bottom: 5000 })).toEqual({
      from: 9,
      to: 9,
    });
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

  it('draws the view and as much again on either side', () => {
    expect(nextSpan(tops, null, view, 500)).toEqual({ from: 45, to: 59 });
  });

  it('keeps what is drawn while it holds the view and isn’t too much', () => {
    const drawn = { from: 44, to: 60 };
    expect(nextSpan(tops, drawn, view, 500)).toBe(drawn);
  });

  it('draws anew once the view nears an end of what is drawn', () => {
    const drawn = { from: 45, to: 56 };
    expect(nextSpan(tops, drawn, view, 500)).toEqual({ from: 45, to: 59 });
  });

  it('draws anew once what is drawn reaches too far', () => {
    const drawn = { from: 20, to: 59 };
    expect(nextSpan(tops, drawn, view, 500)).toEqual({ from: 45, to: 59 });
  });
});
