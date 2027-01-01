import { expect, it } from 'vitest';
import { placeWithin } from '../shared/index.ts';

it('keeps the button within the screen, wherever it is let go', () => {
  const room = { width: 390, height: 800 };
  for (const [left, top, place] of [
    [-50, -50, { x: 0, y: 0 }],
    [900, 900, { x: 1, y: 1 }],
    [171, 376, { x: 0.5, y: 0.5 }],
  ] as const)
    expect(placeWithin(left, top, room), `${left}, ${top}`).toEqual(place);
});
