import { expect, it } from 'vitest';
import { tell } from '../../../shared/story/index.ts';
import { bigPicture } from '../index.ts';

const measure = (text: string, size: number) => text.length * size * 0.5;
const SIZES = [
  { width: 800, height: 570, isWide: true },
  { width: 380, height: 600, isWide: false },
];
const told = SIZES.flatMap((size) =>
  bigPicture.pages.map((page) => ({
    name: page.name,
    scenes: tell(page, bigPicture.script, size, measure),
  })),
);

it.each(told)('$name moves on words, one after another', ({ scenes }) => {
  const times = scenes.map(({ at }) => at);
  expect(times).toEqual(times.toSorted((a, b) => a - b));
});

it.each(told)('$name grows a box only out of one there', ({ scenes }) => {
  const lost = scenes.flatMap(({ at, boxes, into }, i) => {
    const before = new Set(scenes[i - 1]?.boxes.map(({ id }) => id));
    const now = new Set(boxes.map(({ id }) => id));
    return [
      ...boxes
        .filter(({ id, from }) => from && !before.has(id) && !before.has(from))
        .map(({ id, from }) => `${at}: ${id} from ${from}`),
      ...Object.entries(into)
        .filter(([gone, goal]) => !before.has(gone) || !now.has(goal))
        .map(([gone, goal]) => `${at}: ${gone} into ${goal}`),
    ];
  });
  expect(lost).toEqual([]);
});
