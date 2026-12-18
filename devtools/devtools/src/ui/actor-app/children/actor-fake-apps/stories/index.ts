import { Story } from '@kestack/kabuki/fake';
import { FakeApps, readOf, recentOf, runningOf } from '../index.js';

const story = Story.for(FakeApps);
const server = (control: string) =>
  Story.control('devtoolsServer', control, {});

const folder = '/code/kestack/apps/hybrid';

export const fakeAppsStories = [
  story('asks to start an app', {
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
            next: [
              story('tries again and the build finishes', {
                steps: [
                  server('FinishBuilds'),
                  story.send({ _tag: 'RetryAsked' }),
                ],
                expect: (one) =>
                  one._tag === 'Idle' && runningOf(one).length === 1,
              }),
              story('puts the failure away', {
                steps: [story.send({ _tag: 'Dismissed' })],
                expect: (one) => one._tag === 'Idle',
              }),
            ],
          }),
          story('cancels', {
            steps: [story.send({ _tag: 'BuildCancelled' })],
            expect: (one) => one._tag === 'Idle' && runningOf(one).length === 0,
          }),
        ],
      }),
      story('closes the question', {
        steps: [story.send({ _tag: 'Dismissed' })],
        expect: (one) => one._tag === 'Idle',
      }),
    ],
  }),
];

export const runningStories = [
  story('stops the first', {
    steps: [server('HoldStops'), story.send({ _tag: 'StopAsked', folder })],
    expect: (one) =>
      one.model.stopping.includes(folder) && runningOf(one).length === 2,
    next: [
      story('it stops', {
        steps: [server('FinishStops')],
        expect: (one) =>
          one.model.stopping.length === 0 && runningOf(one).length === 1,
      }),
      story('the DevTools Server can’t stop it', {
        steps: [server('RefuseStops')],
        expect: (one) =>
          one.model.unstopped !== null && runningOf(one).length === 2,
        next: [
          story('tries again and it stops', {
            steps: [
              server('FinishStops'),
              story.send({ _tag: 'StopAsked', folder }),
            ],
            expect: (one) =>
              one.model.unstopped === null && runningOf(one).length === 1,
          }),
        ],
      }),
    ],
  }),
  story('starts another', {
    steps: [
      server('HoldBuilds'),
      story.send({ _tag: 'StartAsked' }),
      story.send({ _tag: 'FolderChosen', folder: '/code/kestack/apps/slides' }),
    ],
    expect: (one) =>
      one._tag === 'Building' &&
      one.state.line !== '' &&
      runningOf(one).length === 2,
  }),
  story('the DevTools Server stops answering', {
    steps: [server('StopAnswering')],
    expect: (one) =>
      readOf(one)._tag === 'Failure' && runningOf(one).length === 2,
  }),
];

export const recentStories = [
  story('starts one again', {
    steps: [server('HoldBuilds'), story.send({ _tag: 'RecentChosen', folder })],
    expect: (one) =>
      one._tag === 'Building' &&
      one.state.line !== '' &&
      recentOf(one).length === 1,
    next: [
      story('the build finishes', {
        steps: [server('FinishBuilds')],
        expect: (one) =>
          one._tag === 'Idle' &&
          runningOf(one).length === 1 &&
          recentOf(one).length === 1,
      }),
    ],
  }),
  story('removes one from Recent', {
    steps: [story.send({ _tag: 'ForgetAsked', folder })],
    expect: (one) => recentOf(one).length === 1,
  }),
];
