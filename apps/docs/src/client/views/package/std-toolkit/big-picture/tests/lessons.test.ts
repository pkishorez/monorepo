import { expect, it } from 'vitest';
import { clipOn, TALL, tell, WIDE } from '../../../../shared/story/index.ts';
import { bigPicture } from '../index.ts';

const measure = (text: string, size: number) => text.length * size * 0.5;
const told = [WIDE, TALL].flatMap((size) =>
  bigPicture.map((lesson) => ({
    name: lesson.name,
    scenes: tell(lesson, size, measure),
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

const clips = bigPicture.flatMap((lesson) =>
  lesson.script.lines.map((line) => ({
    name: `${lesson.name}, ${line.id}`,
    scenes: clipOn(lesson, line).scenes,
  })),
);

it.each(clips)('$name has something to show beside its text', ({ scenes }) => {
  expect(scenes.length).toBeGreaterThan(1);
  expect(scenes.at(-1)?.boxes).not.toEqual([]);
});
