import { Story } from '@kestack/kabuki/fake';
import { Copy } from '../index.js';

const story = Story.for(Copy);

const keeps = story.send({
  _tag: 'KeepAsked',
  title: 'Talk',
  path: 'videos/talk.mp4',
});

export const askedStories = [
  story('is not asked to keep anything yet', {
    expect: (copy) => copy.state._tag === 'Idle',
    next: [
      story('keeps the talk', {
        steps: [keeps],
        expect: (copy) => copy.state._tag === 'Kept',
      }),
    ],
  }),
];

export const slowStorageStories = [
  story('asks to keep the talk while the device is slow to write', {
    steps: [keeps],
    expect: (copy) => copy.state._tag === 'Preparing',
    next: [
      story('the device writes', {
        steps: [Story.control('disk', 'StorageAnswers', {})],
        expect: (copy) => copy.state._tag === 'Kept',
      }),
    ],
  }),
];

export const blockedStories = [
  story('asks to keep the talk where the browser can’t keep files', {
    steps: [keeps],
    expect: (copy) =>
      copy.state._tag === 'Refused' &&
      copy.state.why === 'This browser can’t keep files',
  }),
];

export const slowComputerStories = [
  story('asks to keep the talk while the Computer is slow', {
    steps: [keeps],
    expect: (copy) =>
      copy.state._tag === 'Keeping' && copy.state.progress === 0.5,
    next: [
      story('the Computer answers', {
        steps: [Story.control('disk', 'ComputerAnswers', {})],
        expect: (copy) => copy.state._tag === 'Kept',
      }),
      story('the Computer refuses', {
        steps: [Story.control('disk', 'ComputerRefuses', {})],
        expect: (copy) => copy.state._tag === 'Failed',
      }),
    ],
  }),
];

export const leftStories = [
  story('waits for the Computer to keep what was left', {
    expect: (copy) => copy.state._tag === 'Waiting',
    next: [
      story('the Computer comes back', {
        steps: [Story.control('disk', 'ComesOnline', {})],
        expect: (copy) => copy.state._tag === 'Kept',
      }),
    ],
  }),
];
