import { Scene } from '@kestack/kabuki/fake';
import {
  fakeAppScenes,
  unbuiltScenes,
} from '../children/actor-fake-app/scenes/index.js';
import {
  fakeAppsScenes,
  keptScenes,
  lostScenes,
  projectScenes,
} from '../children/actor-fake-apps/scenes/index.js';
import {
  firstProjectScenes,
  lostProjectScenes,
  projectsScenes,
} from '../children/actor-projects/scenes/index.js';
import {
  keptOf,
  readOf,
  tabsOpenIn,
} from '../children/actor-fake-apps/index.js';
import { projectsOf } from '../children/actor-projects/index.js';
import { App, openOf } from '../index.js';

const scene = Scene.for(App);

const server = (control: string, payload: unknown = {}) =>
  Scene.control('devtoolsServer', control, payload);

const KESTACK = '/Users/ada/code/kestack';
const HYBRID = `${KESTACK}/apps/hybrid`;
const DOCS = `${KESTACK}/apps/docs`;
const HYBRID_TOO = '/Users/ada/code/trees/connect-v2/apps/hybrid';
const NOTES = '/Users/ada/code/notes/app';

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
      scene.child('projects', firstProjectScenes),
    ],
  }),
  scene.opens('Opens DevTools with a Project', {
    steps: [
      server('KeepProject', { folder: KESTACK }),
      server('ServeApp', { folder: HYBRID }),
      server('KeepApp', { folder: HYBRID_TOO }),
      server('KeepApp', { folder: NOTES }),
    ],
    expect: (app) =>
      projectsOf(app.children.projects).length === 1 &&
      keptOf(app.children.fakeApps).length === 3,
    next: [
      scene.child('projects', projectsScenes),
      scene('goes to Fake Apps', {
        steps: [scene.send({ _tag: 'FakeAppsOpened' })],
        next: [scene.child('fakeApps', projectScenes)],
      }),
    ],
  }),
  scene.opens('Opens DevTools with apps it keeps', {
    steps: [
      server('KeepProject', { folder: KESTACK }),
      server('KeepApp', { folder: DOCS }),
      server('ServeApp', { folder: HYBRID }),
      server('ServeApp', { folder: HYBRID_TOO }),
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
      server('KeepProject', { folder: KESTACK }),
      server('KeepApp', { folder: DOCS }),
      server('ServeApp', { folder: HYBRID }),
      server('LoseFolder', { folder: HYBRID }),
      server('LoseProjectFolder', { folder: KESTACK }),
    ],
    expect: (app) =>
      keptOf(app.children.fakeApps).some(({ where }) => !where.found) &&
      projectsOf(app.children.projects).some(({ found }) => !found),
    next: [
      scene.child('projects', lostProjectScenes),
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
