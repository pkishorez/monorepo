import { expect, it } from 'vitest';
import {
  cuesReached,
  everyTopic,
  isLit,
  isSeen,
  mainStory,
  middlesIn,
  placeTopics,
  readLine,
  sightOn,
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
    open: 'Go [left] or [right].',
    topics: [
      topic('Left', { back: 'Or else?' }),
      topic('Right', {
        back: 'We go right.',
        open: 'It has parts.',
        topics: [
          topic('One', {
            inside: ['A [red] thing.', 'And a [blue one|blue].'],
            back: 'And then?',
            nested: [topic('Small', { back: 'But.' }), topic('Large')],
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

it('tells the tree from top to bottom, without the nested topics', () => {
  expect(says(mainStory(root, END))).toEqual([
    'Home.',
    'Go left or right.',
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

it('goes on with the main story after a nested topic', () => {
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
  expect(reached(0, 0)).toEqual([]);
  expect(reached(first, 0)).toEqual([]);
  expect(reached(first, 1)).toEqual(['red']);
  expect(reached(first + 1, 1)).toEqual(['red']);
  expect(reached(first + 1, 2)).toEqual(['red', 'blue']);
  expect(reached(first + 2, -1)).toEqual(['red', 'blue']);
});

const inStory = (id: string, place: 'inside' | 'back' | 'open' | 'whole') => {
  const moment = mainStory(root, END)
    .concat(storyStartingAt(root, END, find('small')))
    .find((one) => one.topic.id === id && one.place === place);
  if (!moment) throw new Error(`Nothing said ${place} ${id}`);
  return moment;
};

it('puts topics under the middle of the one they belong to, never over each other', () => {
  const middles = middlesIn(root, {
    width: () => 10,
    below: (one) => one.topics,
    gap: 2,
  });
  const at = (id: string) => middles.get(find(id)) ?? NaN;
  expect([at('home'), at('left'), at('right')]).toEqual([0, -6, 6]);
  expect([at('one'), at('two')]).toEqual([0, 12]);
});

it('looks at the next topic when a sentence leads on to it', () => {
  const { around } = sightOn(inStory('left', 'back'));
  expect(around.map(({ id }) => id)).toEqual(['home', 'left', 'right']);
});

it('shows the topics under one once it is told, and keeps them', () => {
  const seen = (id: string, place: 'inside' | 'open' | 'back' | 'whole') =>
    all
      .filter((one) => !one.isNested && isSeen(root, inStory(id, place), one))
      .map((one) => one.id);
  expect(seen('home', 'inside')).toEqual(['home']);
  expect(seen('home', 'open')).toEqual(['home', 'left', 'right']);
  expect(seen('right', 'inside')).toEqual(['home', 'left', 'right']);
  expect(seen('small', 'inside')).toHaveLength(5);
});

it('gives a topic its colour on the word that names it', () => {
  const open = inStory('home', 'open');
  const lit = (word: number) =>
    all.filter((one) => isLit(root, open, word, one)).map(({ id }) => id);
  expect(lit(0)).toEqual(['home']);
  expect(lit(1)).toEqual(['home', 'left']);
  expect(lit(3)).toEqual(['home', 'left', 'right']);
});

it('lifts a nested topic over the open one it belongs to', () => {
  const { open, lifted } = sightOn(inStory('small', 'inside'));
  expect([open?.id, lifted?.id]).toEqual(['one', 'small']);
});
