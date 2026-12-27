import { Schema } from 'effect';
import { Locator, Scene } from '@kestack/kabuki/fake';
import {
  withConnect,
  withoutComputer,
} from '../children/actor-connect-ui/scenes/index.ts';
import { CloudUi } from '../index.ts';

const scene = Scene.for(CloudUi);

const ada = { email: 'ada@kestack.test', name: 'Ada' };

const grace = { email: 'grace@kestack.test', name: 'Grace' };

const signInButton = Locator.role('button', { name: 'Continue with Google' });

const SignIn = Schema.Struct({ asking: Schema.NullOr(Schema.Unknown) });

const isAsking = (world: { readonly [fake: string]: unknown }) =>
  Schema.decodeUnknownSync(SignIn)(world.signIn).asking !== null;

const Kept = Schema.Struct({
  files: Schema.Array(Schema.Struct({ id: Schema.String })),
});

const filesKept = (world: { readonly [fake: string]: unknown }) =>
  Schema.decodeUnknownSync(Kept)(world['downloads']).files;

const connectsComputer = ({ email }: { readonly email: string }) =>
  Scene.control('elsewhere', 'ConnectComputer', { email });

const signsOut = [scene.click(Locator.role('button', { name: 'Sign out' }))];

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
            see: [Locator.text('Your first Computer goes here')],
            next: [scene.child('connectUi', ada.email, withoutComputer)],
          }),
          scene('gives up', {
            steps: [Scene.control('signIn', 'Cancel', {})],
            expect: (cloudUi) => cloudUi._tag === 'SignedOut',
            see: [signInButton],
          }),
        ],
      }),
    ],
  }),
  scene.opens('Opens Connect signed in as Ada, who has a Computer', {
    steps: [
      connectsComputer(ada),
      Scene.control('signIn', 'SignInElsewhere', ada),
    ],
    see: [Locator.text('Signed in as ada@kestack.test')],
    next: [
      scene.child('connectUi', ada.email, withConnect),
      scene('signs out', {
        about: 'What this device kept for Ada is deleted.',
        steps: signsOut,
        expect: (cloudUi, world) =>
          cloudUi._tag === 'SignedOut' && filesKept(world).length === 0,
        see: [signInButton],
      }),
      scene('looks at accounts', {
        about: 'What changes when more than one account is on this device.',
        next: [
          scene('adds Grace’s account', {
            steps: [
              connectsComputer(grace),
              scene.click(Locator.role('button', { name: 'Add an account' })),
              Scene.control('signIn', 'SignInAs', grace),
            ],
            see: [Locator.text('Signed in as grace@kestack.test')],
            next: [
              scene('signs out of it, and Ada’s Connect is back', {
                about: 'Only what this device kept for Grace is deleted.',
                steps: signsOut,
                expect: (_, world) => filesKept(world).length === 1,
                see: [Locator.text('Signed in as ada@kestack.test')],
              }),
              scene('shows Ada’s again', {
                steps: [
                  scene.click(
                    Locator.role('button', { name: 'Show ada@kestack.test' }),
                  ),
                ],
                expect: (_, world) => filesKept(world).length === 2,
                see: [Locator.text('Signed in as ada@kestack.test')],
              }),
            ],
          }),
          scene('this device won’t delete files, and signs out', {
            steps: [
              Scene.control('downloads', 'BreakRemoving', {}),
              ...signsOut,
            ],
            expect: (cloudUi) => cloudUi._tag === 'SignedOut',
            see: [
              Locator.role('alert').hasText(
                'You are signed out, but some of your data is still on this device: This device did not delete it',
              ),
            ],
          }),
        ],
      }),
    ],
  }),
];
