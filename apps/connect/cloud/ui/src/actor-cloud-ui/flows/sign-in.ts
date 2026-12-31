import { Act, Locator } from '@kestack/kabuki/fake';
import { ada, downloads, grace, signIn } from '../../fakes/index.ts';
import {
  atGoogle,
  button,
  finding,
  google,
  open,
  press,
  signedOut,
  unknown,
} from './places.ts';

const { role, text } = Locator;

const item = (name: string) => role('menuitem', { name });

const picks = ({ email }: typeof ada, name: string) => [
  press(`Accounts. Signed in as ${email}`),
  Act.click(item(name)),
];

const openFor = ({ email }: typeof ada) => [
  button(`Accounts. Signed in as ${email}`),
];

const both = 'Grace signed in too';

export const goesToGoogle = signedOut.step('Goes to Google', {
  do: [Act.click(google)],
  to: atGoogle,
  see: [button('Opening Google…').disabled()],
});

export const closesGoogle = atGoogle.step('Closes Google', {
  do: [signIn.do.Cancel()],
  to: signedOut,
  see: [google, role('alert').absent()],
});

export const adaSignsIn = atGoogle.step('Signs in as Ada', {
  do: [signIn.do.SignInAs(ada)],
  to: finding,
  see: [text('Welcome, Ada')],
});

export const triesAgain = unknown.step('Tries again, once it is back', {
  do: [signIn.do.ComeBack(), press('Try again')],
  to: signedOut,
  see: [google],
});

export const googleGoesAway = atGoogle.step('Google can’t be reached', {
  do: [signIn.do.GoAway()],
  to: signedOut,
  see: [
    google,
    text('The sign-in can’t be reached. Check your connection and try again.'),
  ],
});

export const addsGrace = open.step('Adds the account of Grace', {
  do: [...picks(ada, 'Add another account'), signIn.do.SignInAs(grace)],
  see: openFor(grace),
  gives: [both],
});

export const switchesToAda = open.step('Switches to the account of Ada', {
  do: picks(grace, `Switch to ${ada.email}`),
  see: openFor(ada),
  needs: [both],
});

export const signsOutOfBoth = open.step('Signs out of both', {
  do: picks(ada, 'Sign out of all accounts'),
  to: signedOut,
  see: [google],
  needs: [both],
});

export const signsOutButDataStays = open.step(
  'Signs out, and this device can’t delete its data',
  {
    do: [
      downloads.do.BreakRemoving(),
      ...picks(ada, `Sign out of ${ada.email}`),
    ],
    to: signedOut,
    see: [
      google,
      text(
        'You are signed out, but some of your data is still on this device: This device did not delete it',
      ),
    ],
    unless: [both],
  },
);
