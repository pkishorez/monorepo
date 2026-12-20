import { Schema } from 'effect';
import { Scene } from '@kestack/kabuki/fake';
import { scenes as connectScenes } from '../children/actor-connect/scenes/index.ts';
import { Launcher } from '../index.ts';

const scene = Scene.for(Launcher);
const signsIn = (email: string) =>
  Scene.control('signIn', 'SignInElsewhere', { email, name: '' });
const signedIn = signsIn('ada');
const checks = scene.send({ _tag: 'CheckAsked' });
const FIRST = '14'.padEnd(64, '0');
const choose = (version: string) =>
  Scene.control('cloud', 'ChooseConnect', { version });

const cloudIn = Schema.decodeUnknownSync(
  Schema.Struct({
    computers: Schema.Array(
      Schema.Struct({ problem: Schema.NullOr(Schema.String) }),
    ),
  }),
);

const startsOf = (connectProcess: unknown) =>
  Schema.decodeUnknownSync(Schema.Struct({ starts: Schema.Finite }))(
    connectProcess,
  ).starts;

const told = (cloud: unknown) =>
  cloudIn(cloud)
    .computers.map(({ problem }) => problem ?? 'all good')
    .join();

const turnedAway = (name: string, control: string) =>
  scene(name, {
    steps: [Scene.control('cloud', control, {}), checks],
    expect: ({ model, state, children }) =>
      state._tag === 'SignedIn' &&
      model.checkIn.after === model.pace.again &&
      children.connect[0]?.state._tag === 'Running',
  });

export const scenes = [
  scene.opens('Starts on a computer nobody signed in on', {
    expect: ({ state }) => state._tag === 'SignedOut' && state.why === null,
    next: [
      scene('Ada signs in from its terminal', {
        steps: [signedIn],
        expect: ({ state, children }) =>
          state._tag === 'SignedIn' && children.connect.length === 1,
      }),
    ],
  }),
  scene.opens('Starts on a computer Ada signed in on', {
    steps: [signedIn],
    expect: ({ state, children }, { cloud }) =>
      state._tag === 'SignedIn' &&
      children.connect[0]?.state._tag === 'Running' &&
      told(cloud) === 'all good',
    next: [
      scene('Cloud turns it away', {
        next: [
          scene('Cloud releases a major this Launcher is too old for', {
            steps: [Scene.control('cloud', 'ReleaseMajor', {}), checks],
            expect: ({ model, state }) =>
              state._tag === 'Outdated' &&
              model.told === state.why &&
              model.checkIn.after === model.pace.check,
          }),
          turnedAway('Cloud refuses its check-in', 'RefuseCheckIns'),
          turnedAway('Cloud cannot check its sign-in', 'LoseSignInChecks'),
        ],
      }),
      scene('Ada chooses another Connect', {
        steps: [
          Scene.control('downloads', 'HoldDownloads', {}),
          choose('1.5.0'),
          checks,
        ],
        expect: ({ model, children }) =>
          model.wanted?.version === '1.5.0' &&
          children.connect[0]?.state._tag === 'Running',
        next: [
          scene('it arrives', {
            steps: [Scene.control('downloads', 'LetDownloadsArrive', {})],
            expect: ({ children }) =>
              children.connect[0]?.model.version === '1.5.0' &&
              children.connect[0].state._tag === 'Running',
          }),
          scene('it arrives damaged', {
            steps: [Scene.control('downloads', 'DamageDownloads', {})],
            expect: ({ model }, { cloud }) =>
              model.connect?.version === '1.4.0' &&
              model.connect.status === 'Running' &&
              model.downloadFailed !== null &&
              told(cloud) === model.downloadFailed,
          }),
        ],
      }),
      scene('something goes wrong with Connect', {
        next: [
          scene('Ada chooses a Connect that needs a newer Launcher', {
            steps: [
              choose('2.0.0'),
              Scene.control('cloud', 'NeedNewerLauncher', {}),
              checks,
            ],
            expect: ({ state, children }, { cloud }) =>
              state._tag === 'Outdated' &&
              state.why.includes('npx @kestack/connect@latest') &&
              children.connect[0]?.state._tag === 'Running' &&
              told(cloud) === state.why,
          }),
          scene('every start of Connect breaks', {
            steps: [
              Scene.control('connectProcess', 'BreakEveryStart', {}),
              Scene.control('connectProcess', 'Crash', {}),
            ],
            expect: (_, { cloud }) =>
              told(cloud).includes('it is broken on purpose'),
          }),
          scene('the internet goes away', {
            steps: [Scene.control('network', 'GoOffline', {}), checks],
            expect: ({ state, children }) =>
              state._tag === 'SignedIn' &&
              children.connect[0]?.state._tag === 'Running',
          }),
        ],
      }),
      scene.child('connect', FIRST, connectScenes),
      scene('the sign-in changes', {
        next: [
          scene('Ada stops this computer', {
            steps: [Scene.control('cloud', 'StopComputers', {}), checks],
            expect: ({ model, state, children }) =>
              state._tag === 'SignedOut' &&
              state.why?.includes('stopped') === true &&
              model.computerId !== null &&
              children.connect.length === 0,
            next: [
              scene('Ada signs in on it again', {
                steps: [signedIn],
                expect: ({ state, children }) =>
                  state._tag === 'SignedIn' &&
                  children.connect[0]?.state._tag === 'Running',
              }),
            ],
          }),
          scene('Grace signs in, while a newer Connect does not download', {
            steps: [
              Scene.control('downloads', 'DamageDownloads', {}),
              choose('1.5.0'),
              signsIn('grace'),
            ],
            expect: ({ model, state, children }, { connectProcess }) =>
              state._tag === 'SignedIn' &&
              state.signIn.email === 'grace@kestack.test' &&
              model.downloadFailed !== null &&
              children.connect[0]?.state._tag === 'Running' &&
              startsOf(connectProcess) === 2,
          }),
          scene('Ada signs it out from another device', {
            steps: [Scene.control('signIn', 'EndSignIn', {}), checks],
            expect: ({ state, children }) =>
              state._tag === 'SignedOut' &&
              state.why !== null &&
              children.connect.length === 0,
          }),
        ],
      }),
    ],
  }),
  scene.opens('Starts signed in, while Cloud is slow to answer', {
    about:
      'Cloud holds its answer to the check-in back, so the Launcher is signed in with no Connect chosen yet.',
    steps: [signedIn, Scene.control('cloud', 'HoldAnswers', {})],
    expect: ({ model, state, children }) =>
      state._tag === 'SignedIn' &&
      model.checkIn.number === 0 &&
      model.wanted === null &&
      children.connect.length === 0,
    next: [
      scene('Cloud answers', {
        steps: [Scene.control('cloud', 'LetAnswersGo', {})],
        expect: ({ children }, { cloud }) =>
          children.connect[0]?.state._tag === 'Running' &&
          told(cloud) === 'all good',
      }),
    ],
  }),
  scene.opens('Starts signed in, while there is no internet', {
    steps: [signedIn, Scene.control('network', 'GoOffline', {})],
    expect: ({ state, children }) =>
      state._tag === 'SignedIn' && children.connect.length === 0,
    next: [
      scene('the internet comes back', {
        steps: [Scene.control('network', 'ComeBack', {})],
        expect: ({ children }) => children.connect[0]?.state._tag === 'Running',
      }),
    ],
  }),
  scene.opens('Starts signed in, while downloads arrive damaged', {
    steps: [signedIn, Scene.control('downloads', 'DamageDownloads', {})],
    expect: ({ model, children }, { cloud }) =>
      children.connect.length === 0 &&
      model.downloadFailed !== null &&
      told(cloud) === model.downloadFailed,
    next: [
      scene('the internet goes away before one arrives', {
        steps: [Scene.control('network', 'GoOffline', {})],
        expect: ({ model }) =>
          model.downloadFailed?.includes('there is no internet') === true,
      }),
      scene('they arrive well again', {
        steps: [Scene.control('downloads', 'LetDownloadsArrive', {})],
        expect: ({ children }, { cloud }) =>
          children.connect[0]?.state._tag === 'Running' &&
          told(cloud) === 'all good',
      }),
    ],
  }),
  scene.opens('Starts signed in, after Connect came to need a newer Launcher', {
    steps: [signedIn, Scene.control('cloud', 'NeedNewerLauncher', {})],
    expect: ({ state, children }, { cloud }) =>
      state._tag === 'Outdated' &&
      children.connect.length === 0 &&
      told(cloud) === state.why,
  }),
  scene.opens('Starts signed in, after Cloud released a major', {
    steps: [signedIn, Scene.control('cloud', 'ReleaseMajor', {})],
    expect: ({ state }) =>
      state._tag === 'Outdated' &&
      state.why.includes('npx @kestack/connect@latest'),
  }),
];
