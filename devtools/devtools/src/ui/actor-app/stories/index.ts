import { Story } from '@kestack/kabuki/fake';
import {
  fakeAppsStories,
  runningStories,
} from '../children/actor-fake-apps/stories/index.js';
import { readOf, runningOf } from '../children/actor-fake-apps/index.js';
import { App } from '../index.js';

const story = Story.for(App);

const startElsewhere = (folder: string) =>
  Story.control('devtoolsServer', 'StartElsewhere', { folder });

export const stories = [
  story('Opens DevTools with nothing running', {
    expect: (app) => readOf(app.children.fakeApps)._tag === 'Success',
    next: [
      story('goes to Fake Apps', {
        steps: [story.send({ _tag: 'FakeAppsOpened' })],
        next: [story.child('fakeApps', fakeAppsStories)],
      }),
    ],
  }),
  story('Opens DevTools while two Fake Apps run', {
    steps: [
      startElsewhere('/code/kestack/apps/hybrid'),
      startElsewhere('/code/kestack/apps/docs'),
    ],
    expect: (app) => runningOf(app.children.fakeApps).length === 2,
    next: [
      story('goes to Fake Apps', {
        steps: [story.send({ _tag: 'FakeAppsOpened' })],
        next: [story.child('fakeApps', runningStories)],
      }),
    ],
  }),
  story('Opens DevTools while its server is down', {
    steps: [Story.control('devtoolsServer', 'StopAnswering', {})],
    expect: (app) => readOf(app.children.fakeApps)._tag === 'Failure',
    next: [
      story('goes to Fake Apps', {
        steps: [story.send({ _tag: 'FakeAppsOpened' })],
      }),
    ],
  }),
];
