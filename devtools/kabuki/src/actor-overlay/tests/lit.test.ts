import { expect, it } from 'vitest';
import { edgesOf } from '../shared/index.ts';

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
