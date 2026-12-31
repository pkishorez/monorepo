import { Flow, Locator } from '@kestack/kabuki/fake';
import {
  ada,
  cloud,
  connectPage,
  downloads,
  grace,
  line,
  net,
  signIn,
} from '../../fakes/index.ts';
import {
  button,
  finding,
  google,
  noComputer,
  open,
  signedOut,
  unknown,
} from './places.ts';

const { text } = Locator;

const hasComputer = ({ email, computer: name }: typeof ada) =>
  cloud.do.AddComputer({ email, name });

const opensSlowly = [
  hasComputer(ada),
  net.do.HoldAnswers(line),
  downloads.do.HoldDownloads(),
  connectPage.do.HoldStart(),
];

export const nobody = Flow.opens('Opens Connect, signed out', {
  at: signedOut,
  do: opensSlowly,
  see: [text('Your Computers, from anywhere'), google],
});

export const signInAway = Flow.opens(
  'Opens Connect, and the sign-in can’t be reached',
  {
    at: unknown,
    do: [signIn.do.GoAway()],
    see: [
      text(
        'The sign-in can’t be reached. Check your connection and try again.',
      ),
      button('Try again'),
    ],
  },
);

export const graceIsNew = Flow.opens('Opens Connect as Grace, who is new', {
  at: noComputer,
  do: [signIn.do.SignInElsewhere(grace)],
  see: [text('Bring your Computer'), text('It shows up here by itself')],
});

export const adaWaits = Flow.opens(
  'Opens Connect as Ada, and it takes a while',
  {
    at: finding,
    do: [...opensSlowly, signIn.do.SignInElsewhere(ada)],
  },
);

export const adaIsIn = Flow.opens('Opens Connect as Ada', {
  at: open,
  do: [hasComputer(ada), hasComputer(grace), signIn.do.SignInElsewhere(ada)],
  see: [text('Connect opens here')],
});
