import { Locator, Scene } from '@kestack/kabuki/fake';
import { foldingScenes } from '../../kabuki-apps/actor-kabuki-apps/scenes/index.js';
import { sessionsIn, sessionsRead } from '../../replica/index.js';
import {
  connectingScenes,
  sessionInspectorScenes,
  unreachableScenes,
} from '../children/shared/actor-session-inspector/scenes/index.js';
import { projectScenes } from '../../workbench/actor-project/scenes/index.js';
import { App } from '../index.js';

const scene = Scene.for(App);

const server = (control: string, payload: unknown = {}) =>
  Scene.control('devtoolsServer', control, payload);

const SHOP = { name: 'swift-raven', app: 'shop' };
const SHOP_TOO = { name: 'bold-hare', app: 'shop' };
const HYBRID = { name: 'calm-otter', app: 'hybrid' };
const SHOP_THIRD = { name: 'brave-wren', app: 'shop' };

const STALE = Locator.text('Can’t reach DevTools. This is what it said last.');

const statusIn = (read: Parameters<typeof sessionsIn>[0], name: string) =>
  sessionsIn(read).find((session) => session.name === name)?.status;

const appsCount = (read: Parameters<typeof sessionsIn>[0]) =>
  new Set(sessionsIn(read).map(({ app }) => app)).size;

export const scenes = [
  scene.opens('Opens DevTools with no Kabuki app open', {
    expect: (app) =>
      sessionsRead(app)._tag === 'Success' &&
      sessionsIn(sessionsRead(app)).length === 0,
    see: [Locator.text('No Kabuki apps open')],
    next: [
      scene('a Kabuki app opens', {
        steps: [server('OpenSession', HYBRID)],
        expect: (app) =>
          statusIn(sessionsRead(app), HYBRID.name) === 'Connected',
        see: [Locator.role('link', { name: `${HYBRID.name}, connected` })],
      }),
      scene('opens a project of the Workbench', {
        steps: [
          scene.click(
            Locator.role('link', { name: 'monorepo, 1 failed, 5 running' }),
          ),
        ],
        next: [scene.route('Workbench', projectScenes)],
      }),
      scene('adds a project to the Workbench', {
        steps: [
          scene.click(Locator.role('button', { name: 'Add project' })),
          scene.type(
            Locator.role('textbox', { name: 'Folder' }),
            '/Users/ada/code/blog',
          ),
          scene.click(Locator.role('button', { name: 'Add' })),
        ],
        see: [
          Locator.role('link', { name: 'blog, Not running' }),
          Locator.role('link', { name: 'main, Not running' }),
        ],
      }),
    ],
  }),
  scene.opens('Opens DevTools with Kabuki apps open in two apps', {
    steps: [
      server('OpenSession', SHOP),
      server('OpenSession', SHOP_TOO),
      server('OpenSession', HYBRID),
    ],
    expect: (app) => appsCount(sessionsRead(app)) === 2,
    next: [
      scene('opens one', {
        steps: [
          scene.click(
            Locator.role('link', { name: `${HYBRID.name}, connected` }),
          ),
        ],
        next: [
          scene.route(
            'KabukiApp',
            sessionInspectorScenes(HYBRID.name, HYBRID.app),
          ),
        ],
      }),
      scene('the connection of one drops', {
        steps: [server('LoseSession', { name: SHOP.name })],
        expect: (app) =>
          statusIn(sessionsRead(app), SHOP.name) === 'Reconnecting',
        see: [Locator.role('link', { name: `${SHOP.name}, reconnecting` })],
        next: [
          scene('it connects again', {
            steps: [server('BringBackSession', { name: SHOP.name })],
            expect: (app) =>
              statusIn(sessionsRead(app), SHOP.name) === 'Connected',
          }),
          scene('it never comes back', {
            steps: [server('GoneSession', { name: SHOP.name })],
            expect: (app) =>
              statusIn(sessionsRead(app), SHOP.name) === undefined &&
              statusIn(sessionsRead(app), SHOP_TOO.name) === 'Connected',
          }),
        ],
      }),
      scene('DevTools stops answering', {
        steps: [server('StopAnswering')],
        expect: (app) =>
          sessionsRead(app)._tag === 'Failure' &&
          appsCount(sessionsRead(app)) === 2,
        see: [STALE],
      }),
    ],
  }),
  scene.opens('Opens DevTools with three Kabuki Sessions of one app', {
    steps: [
      server('OpenSession', SHOP),
      server('OpenSession', SHOP_TOO),
      server('OpenSession', SHOP_THIRD),
    ],
    expect: (app) =>
      appsCount(sessionsRead(app)) === 1 &&
      sessionsIn(sessionsRead(app)).length === 3,
    see: [
      Locator.role('button', { name: 'shop, 3 open' }),
      Locator.role('link', { name: `${SHOP_THIRD.name}, connected` }),
    ],
    next: [
      scene.child(
        'kabukiApps',
        foldingScenes({ app: SHOP.app, open: 3, first: SHOP.name }),
      ),
    ],
  }),
  scene.opens('Opens DevTools while it is slow to answer', {
    steps: [server('HoldAnswers')],
    expect: (app) => sessionsRead(app)._tag === 'Pending',
    next: [
      scene('DevTools answers', {
        steps: [server('Answer')],
        expect: (app) => sessionsRead(app)._tag === 'Success',
      }),
      scene('goes to the address of a Kabuki app', {
        about:
          'A Kabuki app’s address, typed or opened from its own Remote tab, before DevTools has listed anything.',
        steps: [scene.send({ _tag: 'KabukiAppOpened', name: HYBRID.name })],
        next: [scene.route('KabukiApp', connectingScenes(HYBRID))],
      }),
    ],
  }),
  scene.opens('Opens DevTools while its server is down', {
    steps: [server('StopAnswering')],
    expect: (app) => sessionsRead(app)._tag === 'Failure',
    see: [Locator.text('Can’t reach DevTools')],
    next: [
      scene('goes to the address of a Kabuki app', {
        about:
          'A Kabuki app’s address, typed or opened from its own Remote tab, while DevTools is down.',
        steps: [scene.send({ _tag: 'KabukiAppOpened', name: HYBRID.name })],
        next: [scene.route('KabukiApp', unreachableScenes)],
      }),
    ],
  }),
];
