import { Locator, Scene, Step } from '@kestack/kabuki/fake';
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
import { CloudUi, CloudUiView } from '../index.ts';
import {
  firstComputer,
  onceOpen,
  whileOpening,
} from '../children/actor-connect-screen/scenes/index.ts';

const scene = Scene.for(CloudUi, { view: CloudUiView });

const { text } = Locator;

const button = (name: string) => Locator.role('button', { name });

const google = button('Continue with Google');

const UNREACHED =
  'The sign-in can’t be reached. Check your connection and try again.';

export const scenes = [
  scene.opens('Signed out', {
    see: [text('Your Computers, from anywhere'), google],
    next: [
      scene('Goes to Google', {
        steps: [Step.click(google)],
        see: [button('Opening Google…').disabled()],
        next: [
          scene('Closes Google', {
            steps: [signIn.do.Cancel()],
            see: [google, Locator.role('alert').absent()],
          }),
          scene('The sign-in can’t be reached', {
            steps: [signIn.do.GoAway()],
            see: [google, text(UNREACHED)],
          }),
        ],
      }),
      scene('Signs in as Ada', {
        steps: [
          cloud.do.AddComputer({ email: ada.email, name: ada.computer }),
          net.do.HoldAnswers(line),
          downloads.do.HoldDownloads(),
          connectPage.do.HoldStart(),
          Step.click(google),
          signIn.do.SignInAs(ada),
        ],
        see: [text('Welcome, Ada'), text('Finding your Computers…')],
        next: [scene.child('connectScreen', ada.email, whileOpening)],
      }),
      scene('Signs in as Grace, who is new', {
        steps: [Step.click(google), signIn.do.SignInAs(grace)],
        expect: ({ _tag }) => _tag === 'SignedIn',
        next: [scene.child('connectScreen', grace.email, firstComputer)],
      }),
    ],
  }),
  scene.opens('The sign-in can’t be reached', {
    steps: [signIn.do.GoAway()],
    see: [text(UNREACHED), button('Try again')],
    next: [
      scene('It comes back', {
        steps: [signIn.do.ComeBack(), Step.click(button('Try again'))],
        see: [google],
      }),
    ],
  }),
  scene.opens('Signed in before', {
    steps: [
      cloud.do.AddComputer({ email: ada.email, name: ada.computer }),
      signIn.do.SignInElsewhere(ada),
    ],
    see: [text('Connect opens here')],
    next: [
      scene.child('connectScreen', ada.email, onceOpen),
      scene('Signs out, and some data stays', {
        steps: [
          downloads.do.BreakRemoving(),
          Step.click(button(`Accounts. Signed in as ${ada.email}`)),
          Step.click(
            Locator.role('menuitem', { name: `Sign out of ${ada.email}` }),
          ),
        ],
        see: [
          google,
          text(
            'You are signed out, but some of your data is still on this device: This device did not delete it',
          ),
        ],
      }),
    ],
  }),
];
