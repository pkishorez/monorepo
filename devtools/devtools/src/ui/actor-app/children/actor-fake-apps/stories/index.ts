import { Story } from '@kestack/kabuki/fake';
import { FakeApps, readOf, runningOf } from '../index.js';

const story = Story.for(FakeApps);
const server = (control: string) =>
  Story.control('devtoolsServer', control, {});

const folder = '/code/kestack/apps/hybrid';

export const fakeAppsStories = [
  story('asks to start one', {
    steps: [story.send({ _tag: 'StartAsked' })],
    expect: (one) => one._tag === 'Choosing',
    next: [
      story('chooses a folder', {
        steps: [
          server('HoldBuilds'),
          story.send({ _tag: 'FolderChosen', folder }),
        ],
        expect: (one) => one._tag === 'Building' && one.state.line !== '',
        next: [
          story('the build finishes', {
            steps: [server('FinishBuilds')],
            expect: (one) =>
              one._tag === 'Idle' &&
              runningOf(one).some((app) => app.folder === folder),
          }),
          story('the build fails', {
            steps: [server('FailBuilds')],
            expect: (one) => one._tag === 'Failed',
          }),
          story('cancels', {
            steps: [story.send({ _tag: 'Dismissed' })],
            expect: (one) => one._tag === 'Idle' && runningOf(one).length === 0,
          }),
        ],
      }),
    ],
  }),
];

export const runningStories = [
  story('stops the first', {
    steps: [story.send({ _tag: 'StopAsked', folder })],
    expect: (one) => runningOf(one).length === 1,
  }),
  story('the DevTools Server stops answering', {
    steps: [server('StopAnswering')],
    expect: (one) =>
      readOf(one)._tag === 'Failure' && runningOf(one).length === 2,
  }),
];
