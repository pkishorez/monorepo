import { expect, it } from 'vitest';
import {
  mainStory,
  placeTopics,
  skipWithinTopic,
  type Topic,
} from '../story/index.ts';

const topic = (name: string, more: Partial<Topic> = {}): Topic => ({
  name,
  colour: 'clay',
  film: () => null,
  inside: [`${name}.`, `More ${name}.`],
  ...more,
});
const story = mainStory(
  placeTopics(topic('Home', { topics: [topic('Left'), topic('Right')] })),
  'The end.',
);

it.each([
  ['back, in one sentence', { at: 3, time: 6 }, -5, { at: 3, time: 1 }],
  ['back, to the one before', { at: 3, time: 2 }, -5, { at: 2, time: 5 }],
  ['back, never before the topic', { at: 2, time: 2 }, -5, { at: 2, time: 0 }],
  ['on, to the one after', { at: 2, time: 6 }, 5, { at: 3, time: 3 }],
  ['on, never past the topic', { at: 3, time: 6 }, 5, { at: 3, time: 7 }],
  ['on, at its very end', { at: 3, time: 7.5 }, 5, { at: 3, time: 7.5 }],
  [
    'the last sentence stands alone',
    { at: 6, time: 2 },
    -5,
    { at: 6, time: 0 },
  ],
] as const)('skips %s', (_, from, by, to) => {
  expect(skipWithinTopic(story, from, by, () => 8)).toEqual(to);
});
