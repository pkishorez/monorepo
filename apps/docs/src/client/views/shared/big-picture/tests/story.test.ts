import { expect, it } from 'vitest';
import {
  cuesReached,
  everyTopic,
  isSettled,
  mainStory,
  placeTopics,
  readLine,
  sightOn,
  stopBetween,
  storyStartingAt,
  type Topic,
} from '../story/index.ts';

const topic = (name: string, more: Partial<Topic> = {}): Topic => ({
  name,
  colour: 'clay',
  film: () => null,
  inside: [`${name}.`],
  ...more,
});

const root = placeTopics(
  topic('Home', {
    open: 'Two ways.',
    topics: [
      topic('Left', { back: 'Or else?', isNotTaken: true }),
      topic('Right', {
        back: 'We go right.',
        open: 'It has parts.',
        topics: [
          topic('One', {
            inside: ['A [red] thing.', 'And a [blue one|blue].'],
            back: 'And then?',
            deeper: [topic('Small', { back: 'But.' }), topic('Large')],
          }),
          topic('Two'),
        ],
      }),
    ],
  }),
);
const END = 'That is all.';
const all = everyTopic(root);
const find = (id: string) => {
  const found = all.find((one) => one.id === id);
  if (!found) throw new Error(`No topic ${id}`);
  return found;
};
const says = (story: ReturnType<typeof mainStory>) =>
  story.map(({ line }) => line.says);

it('tells the tree from top to bottom, without the deeper topics', () => {
  expect(says(mainStory(root, END))).toEqual([
    'Home.',
    'Two ways.',
    'Left.',
    'Or else?',
    'Right.',
    'We go right.',
    'It has parts.',
    'A red thing.',
    'And a blue one.',
    'And then?',
    'Two.',
    'That is all.',
  ]);
});

it('goes on with the main story after a deeper topic', () => {
  const rest = ['And then?', 'Two.', 'That is all.'];
  expect(says(storyStartingAt(root, END, find('small')))).toEqual([
    'Small.',
    'But.',
    'Large.',
    ...rest,
  ]);
  expect(says(storyStartingAt(root, END, find('large')))).toEqual([
    'Large.',
    ...rest,
  ]);
  expect(says(storyStartingAt(root, END, find('two')))).toEqual(rest.slice(1));
});

it('marks the word a cue starts on', () => {
  const { says: text, cues } = readLine(
    'To add, [write a new one|new] and [go].',
  );
  expect(text).toBe('To add, write a new one and go.');
  expect([...cues]).toEqual([
    ['new', 2],
    ['go', 7],
  ]);
});

it('gives a film its cues as they are said, and all of them once it is left', () => {
  const story = mainStory(root, END);
  const one = find('one');
  const first = story.findIndex((moment) => moment.topic === one);
  const reached = (at: number, word: number) => [
    ...cuesReached(story, at, word, one),
  ];
  expect(reached(first, 0)).toEqual([]);
  expect(reached(first, 1)).toEqual(['red']);
  expect(reached(first + 1, 1)).toEqual(['red']);
  expect(reached(first + 1, 2)).toEqual(['red', 'blue']);
  expect(reached(first + 2, -1)).toEqual(['red', 'blue']);
});

it('gives up the way not taken once the other one is told', () => {
  const hollow = mainStory(root, END)
    .filter((moment) => isSettled(moment, find('left')))
    .map(({ line }) => line.says);
  expect(hollow[0]).toBe('We go right.');
  expect(hollow).toHaveLength(7);
});

it('backs out between two topics that are not in sight of each other', () => {
  const at = (id: string, place: 'inside' | 'back' | 'open') => {
    const moment = mainStory(root, END)
      .concat(storyStartingAt(root, END, find('small')))
      .find((one) => one.topic.id === id && one.place === place);
    if (!moment) throw new Error(`Nothing said ${place} ${id}`);
    return sightOn(moment);
  };
  expect(stopBetween(at('one', 'back'), at('two', 'inside'))).toBeUndefined();
  expect(stopBetween(at('home', 'open'), at('left', 'inside'))).toBeUndefined();
  expect(stopBetween(at('large', 'inside'), at('two', 'inside'))?.at.id).toBe(
    'right',
  );
});
