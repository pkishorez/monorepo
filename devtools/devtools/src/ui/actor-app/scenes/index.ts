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
  everyStateScenes,
  firstProjectScenes,
  lostProjectScenes,
  projectsScenes,
  slowPullRequestsScenes,
} from '../children/actor-projects/scenes/index.js';
import {
  keptOf,
  readOf,
  tabsOpenIn,
} from '../children/actor-fake-apps/index.js';
import {
  approvedProjectScenes,
  bigProjectScenes,
  branchesScenes,
  changedSinceProjectScenes,
  cleanScenes,
  failedScenes,
  loadingScenes,
  offlineScenes,
  projectScenes as oneProjectScenes,
  signedOutScenes,
  verdictProjectScenes,
  wholeRepositoryProjectScenes,
} from '../children/actor-project/scenes/index.js';
import {
  projectsOf,
  pullRequestsOf,
  pullRequestsReadOf,
} from '../children/actor-projects/index.js';
import { App, openOf } from '../index.js';

const scene = Scene.for(App);

const server = (control: string, payload: unknown = {}) =>
  Scene.control('devtoolsServer', control, payload);

const KESTACK = '/Users/ada/code/kestack';
const HYBRID = `${KESTACK}/apps/hybrid`;
const DOCS = `${KESTACK}/apps/docs`;
const HYBRID_TOO = '/Users/ada/code/trees/connect-v2/apps/hybrid';
const NOTES = '/Users/ada/code/notes/app';

const REVIEWED = [
  'devtools/devtools/src/ui/actor-app/children/actor-fake-apps/actor.tsx',
  'devtools/devtools/src/ui/actor-app/children/actor-fake-apps/shape.ts',
];

const opensProject = (
  name: string,
  steps: ReadonlyArray<ReturnType<typeof server>>,
  routed: ReturnType<typeof scene.route>,
) =>
  scene.opens(name, {
    steps: [server('KeepProject', { folder: KESTACK }), ...steps],
    next: [
      scene('opens it', {
        steps: [scene.send({ _tag: 'ProjectOpened', id: 'kestack' })],
        next: [routed],
      }),
    ],
  });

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
      scene('opens the Project', {
        steps: [scene.send({ _tag: 'ProjectOpened', id: 'kestack' })],
        next: [scene.route('Project', oneProjectScenes)],
      }),
    ],
  }),
  opensProject('Opens a Project', [], scene.route('Project', branchesScenes)),
  opensProject(
    'Opens a Project while git and GitHub are slow',
    [server('HoldChanges')],
    scene.route('Project', loadingScenes),
  ),
  opensProject(
    'Opens a Project git can’t read',
    [server('FailChanges')],
    scene.route('Project', failedScenes),
  ),
  opensProject(
    'Opens a Project while git cannot reach origin',
    [server('GoOffline')],
    scene.route('Project', offlineScenes),
  ),
  opensProject(
    'Opens a Project, and its review shows the whole repository',
    [],
    scene.route('Project', wholeRepositoryProjectScenes),
  ),
  opensProject(
    'Opens a Project no GitHub account can read',
    [server('SignOutOfGitHub')],
    scene.route('Project', signedOutScenes),
  ),
  opensProject(
    'Opens a Project whose pull request changes 300 files in one folder',
    [server('GrowReview')],
    scene.route('Project', bigProjectScenes),
  ),
  opensProject(
    'Opens a Project with every change committed',
    [server('CleanWorktrees')],
    scene.route('Project', cleanScenes),
  ),
  scene.opens('Opens DevTools with pull requests at every step of my review', {
    steps: [
      server('KeepProject', { folder: KESTACK }),
      server('MarkReviewed', { number: 214, paths: REVIEWED }),
      server('ChangeFile', { path: REVIEWED[0] }),
      server('MarkReviewed', { number: 211, paths: REVIEWED }),
      server('ReviewWhole', { number: 213 }),
    ],
    expect: (app) => pullRequestsOf(app.children.projects).length === 1,
    next: [scene.child('projects', everyStateScenes)],
  }),
  scene.opens('Opens DevTools while GitHub is slow', {
    steps: [server('KeepProject', { folder: KESTACK }), server('HoldChanges')],
    expect: (app) =>
      projectsOf(app.children.projects).length === 1 &&
      pullRequestsReadOf(app.children.projects)._tag === 'Pending',
    next: [scene.child('projects', slowPullRequestsScenes)],
  }),
  scene.opens('Opens DevTools after a pull request changed since my review', {
    steps: [
      server('KeepProject', { folder: KESTACK }),
      server('MarkReviewed', { number: 214, paths: REVIEWED }),
      server('ChangeFile', { path: REVIEWED[0] }),
    ],
    expect: (app) =>
      pullRequestsOf(app.children.projects)[0]?.pullRequests[0]?.progress
        ?.changed === 1,
    next: [
      scene('opens the Project', {
        steps: [scene.send({ _tag: 'ProjectOpened', id: 'kestack' })],
        next: [scene.route('Project', changedSinceProjectScenes)],
      }),
    ],
  }),
  opensProject(
    'Opens a Project whose pull request I reviewed whole',
    [server('ReviewWhole', { number: 214 })],
    scene.route('Project', verdictProjectScenes),
  ),
  scene.opens('Opens DevTools after I approved a pull request', {
    steps: [
      server('KeepProject', { folder: KESTACK }),
      server('ReviewWhole', { number: 214 }),
      server('SendReview', { number: 214, verdict: 'approved' }),
    ],
    expect: (app) =>
      pullRequestsOf(app.children.projects)[0]?.pullRequests[0]?.myReview
        ?.verdict === 'approved',
    next: [
      scene('opens the Project', {
        steps: [scene.send({ _tag: 'ProjectOpened', id: 'kestack' })],
        next: [scene.route('Project', approvedProjectScenes)],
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
