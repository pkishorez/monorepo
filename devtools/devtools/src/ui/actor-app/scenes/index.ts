import { Scene } from '@kestack/kabuki/fake';
import {
  fakeAppScenes,
  unbuiltScenes,
} from '../children/actor-fake-app/scenes/index.js';
import {
  fakeAppsScenes,
  keptScenes,
  lostScenes,
} from '../children/actor-fake-apps/scenes/index.js';
import {
  keptOf,
  readOf,
  tabsOpenIn,
} from '../children/actor-fake-apps/index.js';
import { App, openOf } from '../index.js';

const scene = Scene.for(App);

const server = (control: string, payload: unknown = {}) =>
  Scene.control('devtoolsServer', control, payload);

const HYBRID = '/code/kestack/apps/hybrid';
const DOCS = '/code/kestack/apps/docs';
const HYBRID_TOO = '/code/trees/connect-v2/apps/hybrid';

const SHOP = { name: 'swift-raven', app: 'shop' };
const IN_HYBRID = {
  name: 'calm-otter',
  app: 'hybrid',
  url: 'http://localhost:14400/fakes/hybrid/notifications',
};

export const scenes = [
  scene.opens('Opens DevTools keeping no app', {
    expect: (app) => readOf(app.children.fakeApps)._tag === 'Success',
    next: [
      scene('goes to Fake Apps', {
        steps: [scene.send({ _tag: 'FakeAppsOpened' })],
        next: [scene.child('fakeApps', fakeAppsScenes)],
      }),
    ],
  }),
  scene.opens('Opens DevTools with apps it keeps', {
    steps: [
      server('KeepApp', { folder: DOCS }),
      server('ServeApp', { folder: HYBRID }),
      server('ServeApp', { folder: HYBRID_TOO, worktree: 'connect-v2' }),
      server('OpenTab', IN_HYBRID),
    ],
    expect: (app) =>
      keptOf(app.children.fakeApps).length === 3 &&
      tabsOpenIn(app.children.fakeApps, 'hybrid') === '1 tab open',
    next: [
      scene('goes to Fake Apps', {
        steps: [scene.send({ _tag: 'FakeAppsOpened' })],
        next: [scene.child('fakeApps', keptScenes)],
      }),
      scene('opens one with a build', {
        steps: [scene.send({ _tag: 'FakeAppOpened', id: 'hybrid' })],
        next: [scene.route('FakeApp', fakeAppScenes)],
      }),
      scene('opens one with no build yet', {
        steps: [
          server('HoldBuilds'),
          scene.send({ _tag: 'FakeAppOpened', id: 'docs' }),
        ],
        next: [scene.route('FakeApp', unbuiltScenes)],
      }),
    ],
  }),
  scene.opens('Opens DevTools with an app whose folder is gone', {
    steps: [
      server('KeepApp', { folder: DOCS }),
      server('ServeApp', { folder: HYBRID }),
      server('LoseFolder', { folder: HYBRID }),
    ],
    expect: (app) =>
      keptOf(app.children.fakeApps).some(({ where }) => !where.found),
    next: [
      scene('goes to Fake Apps', {
        steps: [scene.send({ _tag: 'FakeAppsOpened' })],
        next: [scene.child('fakeApps', lostScenes)],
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
