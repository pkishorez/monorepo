import { expect, it } from 'vitest';
import {
  mainStory,
  placeTopics,
  secondsUpTo,
  spokenAfter,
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
const EACH = 8;

it.each([
  ['before the start', -5, { at: 0, time: 0 }],
  ['inside a sentence', 6, { at: 0, time: 6 }],
  ['where a sentence starts', 8, { at: 1, time: 0 }],
  ['in a later topic', 19, { at: 2, time: 3 }],
  ['past the end', 99, { at: 6, time: 8 }],
] as const)('finds the place %s', (_, seconds, place) => {
  expect(spokenAfter(story, seconds, () => EACH)).toEqual(place);
});

it('counts the seconds of every sentence before a place', () => {
  expect(secondsUpTo(story, { at: 2, time: 3 }, () => EACH)).toBe(19);
});
