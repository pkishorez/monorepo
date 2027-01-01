import { expect, it } from 'vitest';
import { edgesOf, sideFor } from '../shared/index.ts';

it('lights all of a component that is drawn, as one', () => {
  expect(
    edgesOf([
      { left: 10, top: 20, right: 50, bottom: 40 },
      { left: 0, top: 30, right: 20, bottom: 90 },
      { left: 0, top: 0, right: 0, bottom: 0 },
    ]),
  ).toEqual({ left: 0, top: 20, right: 50, bottom: 90 });
  expect(edgesOf([])).toBeNull();
});

it('puts the strip where it covers least of the component, and leaves it there', () => {
  const given = { height: 150, screen: 800 };
  for (const [edges, was, side] of [
    [{ top: 700, bottom: 780 }, 'top', 'top'],
    [{ top: 20, bottom: 90 }, 'top', 'bottom'],
    [{ top: 400, bottom: 500 }, 'bottom', 'bottom'],
    [{ top: 60, bottom: 700 }, 'top', 'bottom'],
    [{ top: 120, bottom: 780 }, 'top', 'top'],
    [{ top: 700, bottom: 780 }, 'bottom', 'top'],
  ] as const)
    expect(sideFor(edges, { ...given, side: was }), `${edges.top}`).toBe(side);
});
