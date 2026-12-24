import { Schema } from 'effect';
import { Locator, Scene } from '@kestack/kabuki/fake';
import {
  connectProcess,
  withNoComputer,
  withOneComputer,
  withTwoComputers,
} from '../children/actor-tabs/scenes/index.ts';
import { CloudUi } from '../index.ts';

const scene = Scene.for(CloudUi);

const ada = { email: 'ada@kestack.test', name: 'Ada' };

const grace = { email: 'grace@kestack.test', name: 'Grace' };

const signInButton = Locator.role('button', { name: 'Continue with Google' });

const SignIn = Schema.Struct({ asking: Schema.NullOr(Schema.Unknown) });

const isAsking = (world: { readonly [fake: string]: unknown }) =>
  Schema.decodeUnknownSync(SignIn)(world.signIn).asking !== null;

const asAda = [
  scene.click(signInButton),
  Scene.control('signIn', 'SignInAs', ada),
];

const Storage = Schema.Struct({ cleared: Schema.Array(Schema.String) });

const clearedApps = (world: { readonly [fake: string]: unknown }) =>
  Schema.decodeUnknownSync(Storage)(world['appStorage']).cleared;

const signsOut = [
  scene.click(
    Locator.role('button', {
      name: 'Accounts. Signed in as ada@kestack.test',
    }),
  ),
  scene.click(
    Locator.role('menuitem', { name: 'Sign out of ada@kestack.test' }),
  ),
];

export const scenes = [
  scene.opens('Opens Connect signed out', {
    expect: (cloudUi) => cloudUi._tag === 'SignedOut',
    see: [signInButton],
    next: [
      scene('taps Continue with Google', {
        steps: [scene.click(signInButton)],
        expect: (cloudUi, world) =>
          cloudUi._tag === 'SigningIn' && isAsking(world),
        see: [signInButton.disabled()],
        next: [
          scene('signs in as Ada', {
            steps: [Scene.control('signIn', 'SignInAs', ada)],
            expect: (cloudUi) => cloudUi._tag === 'SignedIn',
            see: [
              Locator.text('Your first Computer goes here'),
              Locator.text('Your Apps go here'),
            ],
            next: [scene.child('tabs', ada.email, withNoComputer)],
          }),
          scene('gives up', {
            steps: [Scene.control('signIn', 'Cancel', {})],
            expect: (cloudUi) => cloudUi._tag === 'SignedOut',
            see: [signInButton],
          }),
        ],
      }),
      scene('Cloud goes away, and signs in as Ada', {
        steps: [Scene.control('net', 'Cut', { host: 'cloud.test' }), ...asAda],
        see: [Locator.role('alert')],
        next: [
          scene('Cloud comes back, and presses Reload', {
            steps: [
              Scene.control('net', 'Restore', { host: 'cloud.test' }),
              scene.click(Locator.role('button', { name: 'Reload' })),
            ],
            see: [Locator.text('Your first Computer goes here')],
          }),
        ],
      }),
      scene('the network slows down, and signs in as Ada', {
        steps: [Scene.control('net', 'HoldAnswers', {}), ...asAda],
        see: [Locator.label('Loading')],
        next: [
          scene('the network answers again', {
            steps: [Scene.control('net', 'LetAnswersGo', {})],
            see: [Locator.text('Your first Computer goes here')],
          }),
        ],
      }),
    ],
  }),
  scene.opens('Opens Connect with Ada signed in on one Computer', {
    steps: [Scene.control('ada-macbook.signIn', 'SignInElsewhere', ada)],
    expect: (_, world) => connectProcess(world, 'ada-macbook').running !== null,
    next: [
      scene('signs in as Ada', {
        steps: asAda,
        see: [Locator.text('Ada-MacBook')],
        next: [
          scene.child('tabs', ada.email, withOneComputer),
          scene('signs out', {
            about: 'What this device kept for Ada is deleted.',
            steps: signsOut,
            expect: (cloudUi, world) =>
              cloudUi._tag === 'SignedOut' && clearedApps(world).length > 0,
            see: [signInButton],
          }),
          scene('this browser won’t delete data, and signs out', {
            steps: [
              Scene.control('appStorage', 'BreakClearing', {}),
              ...signsOut,
            ],
            expect: (cloudUi) => cloudUi._tag === 'SignedOut',
            see: [
              Locator.role('alert').hasText(
                'You are signed out, but some of your data is still on this device: This browser did not delete it',
              ),
            ],
          }),
        ],
      }),
    ],
  }),
  scene.opens('Opens Connect with Ada signed in on two Computers', {
    steps: [
      Scene.control('ada-macbook.signIn', 'SignInElsewhere', ada),
      Scene.control('ada-mini.signIn', 'SignInElsewhere', ada),
    ],
    expect: (_, world) =>
      connectProcess(world, 'ada-macbook').running !== null &&
      connectProcess(world, 'ada-mini').running !== null,
    next: [
      scene('signs in as Ada', {
        steps: asAda,
        see: [Locator.text('Ada-MacBook'), Locator.text('Ada-Mini')],
        next: [
          scene.child('tabs', ada.email, withTwoComputers),
          scene('adds Grace’s account', {
            steps: [
              scene.click(
                Locator.role('button', {
                  name: 'Accounts. Signed in as ada@kestack.test',
                }),
              ),
              scene.click(
                Locator.role('menuitem', { name: 'Add another account' }),
              ),
              Scene.control('signIn', 'SignInAs', grace),
            ],
            see: [Locator.text('Your first Computer goes here')],
            next: [
              scene('signs out of it, and Ada’s Computers are back', {
                about: 'Only what this device kept for Grace is deleted.',
                steps: [
                  scene.click(
                    Locator.role('button', {
                      name: 'Accounts. Signed in as grace@kestack.test',
                    }),
                  ),
                  scene.click(
                    Locator.role('menuitem', {
                      name: 'Sign out of grace@kestack.test',
                    }),
                  ),
                ],
                see: [Locator.text('Ada-MacBook')],
              }),
            ],
          }),
        ],
      }),
    ],
  }),
];
