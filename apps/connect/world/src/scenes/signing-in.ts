import { Locator } from '@kestack/kabuki/fake';
import {
  ada,
  button,
  choose,
  cloud,
  computers,
  device,
  deviceIn,
  grace,
  press,
  scene,
  signIn,
  text,
} from './shared.ts';

const GOOGLE = 'Continue with Google';

const firstComputer = text('Your first Computer goes here');

const accountsOf = ({ email }: { readonly email: string }) =>
  press(`Accounts. Signed in as ${email}`);

const signsOut = [accountsOf(ada), choose(`Sign out of ${ada.email}`)];

export const signedOut = scene.opens('Opens Connect signed out', {
  about: 'Nothing of Connect shows until someone is signed in.',
  see: [button(GOOGLE)],
  next: [
    scene('taps Continue with Google', {
      steps: [press(GOOGLE)],
      see: [button(GOOGLE).disabled()],
      next: [
        scene('signs in as Ada', {
          steps: [signIn.answer(ada)],
          see: [firstComputer],
          next: [
            scene('runs Connect on her MacBook, and it opens by itself', {
              steps: [computers.signIn('Ada-MacBook')],
              see: [text('Ada-MacBook'), text('Your Apps go here')],
            }),
            scene('Cloud can’t be reached while it waits', {
              steps: [cloud.goesAway],
              see: [
                firstComputer,
                Locator.role('status').hasText(
                  'Cloud can’t be reached. Trying again.',
                ),
              ],
            }),
          ],
        }),
        scene('closes the sign-in', {
          steps: [signIn.cancel],
          see: [button(GOOGLE)],
        }),
      ],
    }),
  ],
});

export const accounts = [
  scene('signs out', {
    about: 'Nothing of Ada’s stays on this device.',
    steps: signsOut,
    expect: (_, world) => deviceIn(world).keeps.length === 0,
    see: [button(GOOGLE)],
  }),
  scene('this device won’t delete files, and signs out', {
    steps: [device.refusesToDelete, ...signsOut],
    see: [
      Locator.role('alert').hasText(
        'You are signed out, but some of your data is still on this device: This device did not delete it',
      ),
    ],
  }),
  scene('adds Grace’s account, who has no Computer', {
    steps: [
      accountsOf(ada),
      choose('Add another account'),
      signIn.answer(grace),
    ],
    see: [firstComputer, button(`Accounts. Signed in as ${grace.email}`)],
    next: [
      scene('shows Ada’s again', {
        steps: [accountsOf(grace), choose(`Switch to ${ada.email}`)],
        see: [text('Ada-MacBook')],
      }),
    ],
  }),
];
