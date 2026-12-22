import { Schema } from 'effect';
import { Locator, Scene } from '@kestack/kabuki/fake';
import {
  failureMessage,
  isLoading,
} from '../children/actor-computers/index.ts';
import { scenes as appsScenes } from '../children/actor-apps/scenes/index.ts';
import {
  connectProcess,
  scenes as computersScenes,
} from '../children/actor-computers/scenes/index.ts';
import { App } from '../index.ts';

const scene = Scene.for(App);

const ada = { email: 'ada@kestack.test', name: 'Ada' };

const signInButton = Locator.role('button', { name: 'Continue with Google' });

const onBoth = (world: { readonly [fake: string]: unknown }) =>
  connectProcess(world, 'ada-macbook').running !== null &&
  connectProcess(world, 'ada-mini').running !== null;

const SignIn = Schema.Struct({ asking: Schema.NullOr(Schema.Unknown) });

const isAsking = (world: { readonly [fake: string]: unknown }) =>
  Schema.decodeUnknownSync(SignIn)(world.signIn).asking !== null;

type Next = NonNullable<NonNullable<Parameters<typeof scene>[1]>['next']>;

const tapsSignIn = (next: Next) =>
  scene('taps Continue with Google', {
    steps: [scene.click(signInButton)],
    expect: (_, world) => isAsking(world),
    next,
  });

const signingIn = [Scene.control('signIn', 'SignInAs', ada)];

export const scenes = [
  scene.opens('Opens Connect signed out', {
    expect: (app) => app._tag === 'SignedOut',
    see: [signInButton],
    next: [
      scene('Ada signs in on her Computer, and the Launcher starts Connect', {
        steps: [Scene.control('ada-macbook.signIn', 'SignInElsewhere', ada)],
        expect: (_, world) =>
          connectProcess(world, 'ada-macbook').running !== null,
        next: [
          tapsSignIn([
            scene('signs in as Ada', {
              steps: signingIn,
              expect: (app) => app._tag === 'SignedIn',
              next: [scene.child('computers', computersScenes)],
            }),
          ]),
          scene('her Computer drops off the network', {
            steps: [Scene.control('net', 'Cut', { host: '10.0.0.3' })],
            next: [
              tapsSignIn([
                scene('signs in as Ada', {
                  steps: signingIn,
                  expect: (app) => app._tag === 'SignedIn',
                  see: [
                    Locator.text(
                      'Can’t reach it: Could not open a connection to http://10.0.0.3',
                    ),
                  ],
                }),
              ]),
            ],
          }),
          scene('the network slows down', {
            steps: [Scene.control('net', 'HoldAnswers', {})],
            next: [
              tapsSignIn([
                scene('signs in as Ada', {
                  steps: signingIn,
                  expect: (app) =>
                    app._tag === 'SignedIn' &&
                    isLoading(app.children.computers),
                }),
              ]),
            ],
          }),
        ],
      }),
      scene('Cloud goes away', {
        steps: [Scene.control('net', 'Cut', { host: 'cloud.test' })],
        next: [
          tapsSignIn([
            scene('signs in as Ada', {
              steps: signingIn,
              expect: (app) =>
                app._tag === 'SignedIn' &&
                failureMessage(app.children.computers) !== null,
              see: [
                Locator.text(
                  'Couldn’t reach Cloud: HttpError: Transport error (POST http://cloud.test/rpc/for-connect-ui/). Trying again.',
                ),
              ],
            }),
          ]),
        ],
      }),
      scene('every Connect start breaks', {
        steps: [
          Scene.control('ada-macbook.connectProcess', 'BreakEveryStart', {}),
        ],
        next: [
          scene('Ada signs in on her Computer', {
            steps: [
              Scene.control('ada-macbook.signIn', 'SignInElsewhere', ada),
            ],
            expect: (_, world) =>
              connectProcess(world, 'ada-macbook').starts >= 2,
            next: [
              tapsSignIn([
                scene('signs in as Ada', {
                  steps: signingIn,
                  expect: (app) => app._tag === 'SignedIn',
                  see: [Locator.text('Connect has not started on it yet')],
                }),
              ]),
            ],
          }),
        ],
      }),
    ],
  }),
  scene.opens('Opens Connect signed out, with Ada signed in on two Computers', {
    steps: [
      Scene.control('ada-macbook.signIn', 'SignInElsewhere', ada),
      Scene.control('ada-mini.signIn', 'SignInElsewhere', ada),
    ],
    expect: (app, world) => app._tag === 'SignedOut' && onBoth(world),
    see: [signInButton],
    next: [
      tapsSignIn([
        scene('signs in as Ada', {
          steps: signingIn,
          expect: (app) => app._tag === 'SignedIn',
          see: [
            Locator.text('Hello from Ada-MacBook'),
            Locator.text('Hello from Ada-Mini'),
          ],
          next: [scene.child('apps', appsScenes)],
        }),
      ]),
      scene('her Mac mini drops off the network', {
        steps: [Scene.control('net', 'Cut', { host: '10.0.0.5' })],
        next: [
          tapsSignIn([
            scene('signs in as Ada', {
              steps: signingIn,
              expect: (app) => app._tag === 'SignedIn',
              see: [
                Locator.text('Hello from Ada-MacBook'),
                Locator.text(
                  'Can’t reach it: Could not open a connection to http://10.0.0.5',
                ),
              ],
            }),
          ]),
        ],
      }),
    ],
  }),
];
