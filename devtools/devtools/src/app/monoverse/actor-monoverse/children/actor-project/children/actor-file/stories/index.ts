import { Story } from '@kestack/kabuki/fake';

import { answeredIn } from '../../../../../../replica/index.js';
import { File } from '../index.js';

const story = Story.for(File);

export const codeStories = [
  story('reads the file', {
    expect: ({ data }) => answeredIn(data?.file)?.content != null,
  }),
];

export const binaryStories = [
  story('finds it is not text', {
    expect: ({ data }) => answeredIn(data?.file)?.content === null,
  }),
];

export const diffStories = [
  story('reads what changed', {
    expect: ({ data }) => answeredIn(data?.file)?.diff != null,
    next: [
      story('sees the whole file', {
        steps: [story.send({ _tag: 'WholeChosen', whole: true })],
        expect: ({ model }) => model.whole,
      }),
    ],
  }),
];

export const slowStories = [
  story('waits for the file', {
    expect: ({ data }) => answeredIn(data?.file) === null,
  }),
];

export const failingStories = [
  story('cannot read the file', {
    expect: ({ data }) => data?.file?.value._tag === 'Failure',
    next: [
      story('tries again', {
        steps: [
          Story.control('projects', 'SetAnswer', { of: 'file', to: 'answers' }),
          story.send({ _tag: 'Retried' }),
        ],
        expect: ({ data }) => answeredIn(data?.file) !== null,
      }),
    ],
  }),
];
