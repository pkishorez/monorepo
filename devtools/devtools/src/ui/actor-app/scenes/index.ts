import { Scene } from '@kestack/kabuki/fake';
import { fakeAppScenes } from '../children/actor-fake-app/scenes/index.js';
import {
  fakeAppsScenes,
  recentScenes,
  runningScenes,
} from '../children/actor-fake-apps/scenes/index.js';
import {
  readOf,
  recentOf,
  runningOf,
  tabsOpenIn,
} from '../children/actor-fake-apps/index.js';
import { App, openOf } from '../index.js';

const scene = Scene.for(App);

const server = (control: string, payload: unknown = {}) =>
  Scene.control('devtoolsServer', control, payload);

const HYBRID = '/code/kestack/apps/hybrid';
const DOCS = '/code/kestack/apps/docs';

const SHOP = { name: 'swift-raven', app: 'shop' };
const IN_HYBRID = {
  name: 'calm-otter',
  app: 'hybrid',
  url: 'http://localhost:14400/fakes/hybrid/notifications',
};

export const scenes = [
  scene.opens('Opens DevTools with nothing running', {
    expect: (app) => readOf(app.children.fakeApps)._tag === 'Success',
    next: [
      scene('goes to Fake Apps', {
        steps: [scene.send({ _tag: 'FakeAppsOpened' })],
        next: [scene.child('fakeApps', fakeAppsScenes)],
      }),
    ],
  }),
  scene.opens('Opens DevTools while two Fake Apps run', {
    steps: [
      server('StartElsewhere', { folder: HYBRID }),
      server('StartElsewhere', { folder: DOCS }),
      server('OpenTab', IN_HYBRID),
    ],
    expect: (app) =>
      runningOf(app.children.fakeApps).length === 2 &&
      tabsOpenIn(app.children.fakeApps, 'hybrid') === '1 tab open',
    next: [
      scene('goes to Fake Apps', {
        steps: [scene.send({ _tag: 'FakeAppsOpened' })],
        next: [scene.child('fakeApps', runningScenes)],
      }),
      scene('opens one of them', {
        steps: [scene.send({ _tag: 'FakeAppOpened', id: 'hybrid' })],
        next: [scene.route('FakeApp', fakeAppScenes)],
      }),
    ],
  }),
  scene.opens('Opens DevTools with apps that ran before', {
    steps: [
      server('RunBefore', { folder: DOCS }),
      server('RunBefore', { folder: HYBRID }),
    ],
    expect: (app) => recentOf(app.children.fakeApps).length === 2,
    next: [
      scene('goes to Fake Apps', {
        steps: [scene.send({ _tag: 'FakeAppsOpened' })],
        next: [scene.child('fakeApps', recentScenes)],
      }),
      scene('opens one that isn’t running', {
        steps: [scene.send({ _tag: 'FakeAppOpened', id: 'hybrid' })],
      }),
    ],
  }),
  scene.opens('Opens DevTools while a tab is open', {
    steps: [server('OpenTab', SHOP)],
    expect: (app) => openOf(app).length === 1,
    next: [
      scene('controls it', {
        steps: [scene.send({ _tag: 'TabOpened', name: SHOP.name })],
        next: [
          scene('the tab closes', {
            steps: [server('LoseTab', { name: SHOP.name })],
            expect: (app) => openOf(app)[0]?.leftAt !== null,
            next: [
              scene('a minute passes', {
                steps: [server('CloseTab', { name: SHOP.name })],
                expect: (app) => openOf(app).length === 0,
              }),
            ],
          }),
        ],
      }),
    ],
  }),
  scene.opens('Opens DevTools while its server is down', {
    steps: [server('StopAnswering')],
    expect: (app) => readOf(app.children.fakeApps)._tag === 'Failure',
    next: [
      scene('goes to Fake Apps', {
        steps: [scene.send({ _tag: 'FakeAppsOpened' })],
      }),
    ],
  }),
];
