import { Locator, Scene } from '@kestack/kabuki/fake';
import { failureMessage, isEmpty } from '../children/actor-computers/index.ts';
import { scenes as computersScenes } from '../children/actor-computers/scenes/index.ts';
import { App } from '../index.ts';

const scene = Scene.for(App);

const ada = { email: 'ada@kestack.test', name: 'Ada' };

export const scenes = [
  scene.opens('Opens Connect signed out', {
    expect: (app) => app._tag === 'SignedOut',
    see: [Locator.role('button', { name: 'Sign in' })],
    next: [
      scene('signs in as Ada', {
        steps: [
          scene.click(Locator.role('button', { name: 'Sign in' })),
          Scene.control('signIn', 'SignInAs', ada),
        ],
        expect: (app) => app._tag === 'SignedIn',
        next: [scene.child('computers', computersScenes)],
      }),
    ],
  }),
  scene.opens('Opens Connect signed in, before ever running Connect', {
    steps: [
      Scene.control('signIn', 'SignInElsewhere', ada),
      Scene.control('cloud', 'ForgetComputers', {}),
    ],
    expect: (app) => app._tag === 'SignedIn' && isEmpty(app.children.computers),
    see: [Locator.text('No Computers yet')],
  }),
  scene.opens('Opens Connect signed in, while Cloud is away', {
    steps: [
      Scene.control('signIn', 'SignInElsewhere', ada),
      Scene.control('cloud', 'StopAnswering', {}),
    ],
    expect: (app) =>
      app._tag === 'SignedIn' &&
      failureMessage(app.children.computers) !== null,
    see: [Locator.text('Couldn’t reach Cloud: Cloud is down. Trying again.')],
  }),
  scene.opens('Opens Connect signed in, while its Computer is unreachable', {
    steps: [
      Scene.control('connectServer', 'StopAnswering', {}),
      Scene.control('signIn', 'SignInElsewhere', ada),
    ],
    expect: (app) => app._tag === 'SignedIn',
    see: [
      Locator.text(
        'Can’t reach it: Could not open a connection to http://fake',
      ),
    ],
  }),
];
