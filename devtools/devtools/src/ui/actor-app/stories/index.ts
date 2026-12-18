import { Story } from '@kestack/kabuki/fake';
import { fakeAppStories } from '../children/actor-fake-app/stories/index.js';
import {
  fakeAppsStories,
  recentStories,
  runningStories,
} from '../children/actor-fake-apps/stories/index.js';
import {
  readOf,
  recentOf,
  runningOf,
} from '../children/actor-fake-apps/index.js';
import { App, openOf } from '../index.js';

const story = Story.for(App);

const server = (control: string, payload: unknown = {}) =>
  Story.control('devtoolsServer', control, payload);

const HYBRID = '/code/kestack/apps/hybrid';
const DOCS = '/code/kestack/apps/docs';

const SHOP = { name: 'swift-raven', app: 'shop' };
const IN_HYBRID = {
  name: 'calm-otter',
  app: 'hybrid',
  url: 'http://localhost:14400/fakes/hybrid/notifications',
};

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
      server('StartElsewhere', { folder: HYBRID }),
      server('StartElsewhere', { folder: DOCS }),
      server('OpenTab', IN_HYBRID),
    ],
    expect: (app) => runningOf(app.children.fakeApps).length === 2,
    next: [
      story('goes to Fake Apps', {
        steps: [story.send({ _tag: 'FakeAppsOpened' })],
        next: [story.child('fakeApps', runningStories)],
      }),
      story('opens one of them', {
        steps: [story.send({ _tag: 'FakeAppOpened', id: 'hybrid' })],
        next: [story.route('FakeApp', fakeAppStories)],
      }),
    ],
  }),
  story('Opens DevTools with apps that ran before', {
    steps: [
      server('RunBefore', { folder: DOCS }),
      server('RunBefore', { folder: HYBRID }),
    ],
    expect: (app) => recentOf(app.children.fakeApps).length === 2,
    next: [
      story('goes to Fake Apps', {
        steps: [story.send({ _tag: 'FakeAppsOpened' })],
        next: [story.child('fakeApps', recentStories)],
      }),
      story('opens one that isn’t running', {
        steps: [story.send({ _tag: 'FakeAppOpened', id: 'hybrid' })],
      }),
    ],
  }),
  story('Opens DevTools while a tab is open', {
    steps: [server('OpenTab', SHOP)],
    expect: (app) => openOf(app).length === 1,
    next: [
      story('controls it', {
        steps: [story.send({ _tag: 'TabOpened', name: SHOP.name })],
        next: [
          story('the tab closes', {
            steps: [server('LoseTab', { name: SHOP.name })],
            expect: (app) => openOf(app)[0]?.leftAt !== null,
            next: [
              story('a minute passes', {
                steps: [server('CloseTab', { name: SHOP.name })],
                expect: (app) => openOf(app).length === 0,
              }),
            ],
          }),
        ],
      }),
    ],
  }),
  story('Opens DevTools while its server is down', {
    steps: [server('StopAnswering')],
    expect: (app) => readOf(app.children.fakeApps)._tag === 'Failure',
    next: [
      story('goes to Fake Apps', {
        steps: [story.send({ _tag: 'FakeAppsOpened' })],
      }),
    ],
  }),
];
