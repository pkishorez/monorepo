import { expect, it } from 'vitest';
import { besideButton, placeWithin } from '../shared/index.ts';

it('keeps the button within the screen, wherever it is let go', () => {
  const room = { width: 390, height: 800 };
  for (const [left, top, place] of [
    [-50, -50, { x: 0, y: 0 }],
    [900, 900, { x: 1, y: 1 }],
    [171, 376, { x: 0.5, y: 0.5 }],
  ] as const)
    expect(placeWithin(left, top, room), `${left}, ${top}`).toEqual(place);
});

it('puts the card where there is room: under a button at the top, over one at the foot', () => {
  expect(besideButton({ x: 1, y: 0.1 })).toHaveProperty('top');
  expect(besideButton({ x: 1, y: 0.9 })).toHaveProperty('bottom');
});
