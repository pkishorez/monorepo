import { Story } from '@kestack/kabuki/fake';

import { answeredIn } from '../../../../../../replica/index.js';
import { Shots } from '../index.js';

const story = Story.for(Shots);

const FAILED = 'opens-connect-while-offline/the-network-comes-back';

const hasTaken = story('sees the pictures taken before', {
  expect: ({ data }) => (answeredIn(data?.looked)?.stories.length ?? 0) > 0,
  next: [
    story('sees them on a desktop', {
      steps: [story.send({ _tag: 'SizeChosen', size: 'desktop' })],
      expect: ({ model }) => model.size === 'desktop',
    }),
    story('opens one of them', {
      steps: [
        story.send({
          _tag: 'PictureOpened',
          story: 'opens-connect-for-the-first-time/chooses-google',
        }),
      ],
      expect: ({ model }) => model.opened !== null,
    }),
    story('reads why one Story failed', {
      steps: [story.send({ _tag: 'OutputChosen', story: FAILED })],
      expect: ({ model }) => model.output === FAILED,
      next: [
        story('plays only that one again', {
          steps: [story.send({ _tag: 'RunAsked', story: FAILED })],
          expect: ({ model }) =>
            model.running === null && model.output === null,
        }),
      ],
    }),
  ],
});

export const takenStories = [hasTaken];

export const slowStories = [
  story('waits for its pictures', {
    expect: ({ data }) => answeredIn(data?.looked) === null,
  }),
];

export const neverTakenStories = [
  story('finds no pictures', {
    expect: ({ data }) => answeredIn(data?.looked)?.stories.length === 0,
    next: [
      story('asks for them, and is asked where the app runs', {
        steps: [story.send({ _tag: 'RunAsked', story: null })],
        expect: ({ model }) => model.asking !== null,
        next: [
          story('gives its address, and they come in one by one', {
            steps: [
              story.send({ _tag: 'UrlTyped', url: 'http://localhost:14600' }),
              story.send({ _tag: 'UrlChosen' }),
            ],
            expect: ({ model: { running } }) =>
              running !== null &&
              running.waiting.length > 0 &&
              running.waiting.length <= running.of / 2,
            next: [
              story('stops half way, and keeps those taken', {
                steps: [story.send({ _tag: 'Stopped' })],
                expect: ({ model }) =>
                  model.running === null && (model.stories?.length ?? 0) > 0,
              }),
              story('has them all', {
                steps: [Story.control('projects', 'SetPace', { pace: 'all' })],
                expect: ({ model }) => model.running === null,
              }),
            ],
          }),
        ],
      }),
    ],
  }),
];

const shots = (to: 'answers' | 'fails') =>
  Story.control('projects', 'SetAnswer', { of: 'shots', to });

export const failingStories = [
  story('cannot look for its pictures', {
    expect: ({ data }) => data?.looked?.value._tag === 'Failure',
    next: [
      story('tries again', {
        steps: [shots('answers'), story.send({ _tag: 'Retried' })],
        expect: ({ data }) => answeredIn(data?.looked) !== null,
        next: [
          story('takes the pictures again, and the app does not answer', {
            steps: [
              shots('fails'),
              story.send({ _tag: 'RunAsked', story: null }),
            ],
            expect: ({ model }) => model.runProblem !== null,
          }),
        ],
      }),
    ],
  }),
];

export const notOnDiskStories = [
  story('finds the branch is not on this computer', {
    expect: ({ data }) => answeredIn(data?.looked)?.onDisk === false,
  }),
];
