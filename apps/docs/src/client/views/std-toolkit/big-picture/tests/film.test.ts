import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { bigPicture } from '../index.ts';

const pen = { font: '', measureText: () => ({ width: 300 }) };

beforeEach(() => {
  vi.stubGlobal('document', {
    createElement: () => ({ getContext: () => pen }),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

it('changes the picture only on words the voice says, one after another', () => {
  const times = bigPicture
    .scenes({ sans: 'sans', mono: 'mono' })
    .map(({ at }) => at);
  expect(times).toEqual(times.toSorted((a, b) => a - b));
  expect(times.at(-1)).toBeLessThan(bigPicture.script.seconds);
});

it('grows a box only out of a box that was there', () => {
  const scenes = bigPicture.scenes({ sans: 'sans', mono: 'mono' });
  const lost = scenes.flatMap(({ at, boxes, into }, i) => {
    const before = new Set(scenes[i - 1]?.boxes.map(({ id }) => id));
    const now = new Set(boxes.map(({ id }) => id));
    return [
      ...boxes
        .filter(
          ({ id, from }) =>
            from && !id.includes('.') && !before.has(id) && !before.has(from),
        )
        .map(({ id, from }) => `${at}: ${id} from ${from}`),
      ...Object.entries(into)
        .filter(([gone, goal]) => !before.has(gone) || !now.has(goal))
        .map(([gone, goal]) => `${at}: ${gone} into ${goal}`),
    ];
  });
  expect(lost).toEqual([]);
});
