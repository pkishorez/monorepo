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
} from '../shared/index.ts';

const GOOGLE = 'Continue with Google';

const LEAVING = 'Opening Google…';

const firstComputer = text('Your first Computer goes here');

const promise = text(
  'Run your Apps on your own Computers, and open them on any device.',
);

const cannotBeReached = Locator.role('alert').hasText(
  'The sign-in can’t be reached. Check your connection and try again.',
);

const accountsOf = ({ email }: { readonly email: string }) =>
  press(`Accounts. Signed in as ${email}`);

const signsOut = [accountsOf(ada), choose(`Sign out of ${ada.email}`)];

export const signedOut = scene.opens('Opens Connect signed out', {
  about: 'Nothing of Connect shows until someone is signed in.',
  see: [promise, button(GOOGLE)],
  next: [
    scene('taps Continue with Google', {
      steps: [press(GOOGLE)],
      see: [button(LEAVING).disabled()],
      next: [
        scene('signs in as Ada', {
          steps: [signIn.answer(ada)],
          see: [firstComputer],
          next: [
            scene('runs Connect on her MacBook, and it opens by itself', {
              steps: [computers.signIn('Ada-MacBook')],
              see: [text('Ada-MacBook'), button('Assistant')],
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
          about: 'They know they closed it, so nothing is said.',
          steps: [signIn.cancel],
          see: [promise, button(GOOGLE)],
        }),
        scene('the sign-in goes away', {
          steps: [signIn.goesAway],
          see: [cannotBeReached, button(GOOGLE)],
          next: [
            scene('it comes back, and she signs in', {
              steps: [signIn.comesBack, press(GOOGLE), signIn.answer(ada)],
              see: [firstComputer],
            }),
          ],
        }),
      ],
    }),
  ],
});

export const cutOff = scene.opens('Opens Connect while the sign-in is away', {
  about: 'It is the same page, with one more try as its button.',
  steps: [signIn.goesAway],
  see: [cannotBeReached, button('Try again')],
  next: [
    scene('tries again once it is back', {
      steps: [signIn.comesBack, press('Try again')],
      see: [promise, button(GOOGLE)],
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
