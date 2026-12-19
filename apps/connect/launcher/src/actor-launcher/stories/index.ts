import { Schema } from 'effect';
import { Story } from '@kestack/kabuki/fake';
import { stories as connectStories } from '../children/actor-connect/stories/index.ts';
import { Launcher } from '../index.ts';

const story = Story.for(Launcher);
const signsIn = (email: string) =>
  Story.control('signIn', 'SignInElsewhere', { email, name: '' });
const signedIn = signsIn('ada');
const checks = story.send({ _tag: 'CheckAsked' });
const FIRST = '14'.padEnd(64, '0');
const choose = (version: string) =>
  Story.control('cloud', 'ChooseConnect', { version });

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

export const stories = [
  story('Starts on a computer nobody signed in on', {
    expect: ({ state }) => state._tag === 'SignedOut' && state.why === null,
    next: [
      story('Ada signs in from its terminal', {
        steps: [signedIn],
        expect: ({ state, children }) =>
          state._tag === 'SignedIn' && children.connect.length === 1,
      }),
    ],
  }),
  story('Starts on a computer Ada signed in on', {
    steps: [signedIn],
    expect: ({ state, children }, { cloud }) =>
      state._tag === 'SignedIn' &&
      children.connect[0]?.state._tag === 'Running' &&
      told(cloud) === 'all good',
    next: [
      story('Cloud releases a major this Launcher is too old for', {
        steps: [Story.control('cloud', 'ReleaseMajor', {}), checks],
        expect: ({ model, state }) =>
          state._tag === 'Outdated' &&
          model.told === state.why &&
          model.checkIn.after === model.pace.check,
      }),
      story('Ada chooses another Connect', {
        steps: [
          Story.control('downloads', 'HoldDownloads', {}),
          choose('1.5.0'),
          checks,
        ],
        expect: ({ model, children }) =>
          model.wanted?.version === '1.5.0' &&
          children.connect[0]?.state._tag === 'Running',
        next: [
          story('it arrives', {
            steps: [Story.control('downloads', 'LetDownloadsArrive', {})],
            expect: ({ children }) =>
              children.connect[0]?.model.version === '1.5.0' &&
              children.connect[0].state._tag === 'Running',
          }),
          story('it arrives damaged', {
            steps: [Story.control('downloads', 'DamageDownloads', {})],
            expect: ({ model }, { cloud }) =>
              model.connect?.version === '1.4.0' &&
              model.connect.status === 'Running' &&
              model.downloadFailed !== null &&
              told(cloud) === model.downloadFailed,
          }),
        ],
      }),
      story('something goes wrong with Connect', {
        next: [
          story('Ada chooses a Connect that needs a newer Launcher', {
            steps: [
              choose('2.0.0'),
              Story.control('cloud', 'NeedNewerLauncher', {}),
              checks,
            ],
            expect: ({ state, children }, { cloud }) =>
              state._tag === 'Outdated' &&
              state.why.includes('npx @kestack/connect@latest') &&
              children.connect[0]?.state._tag === 'Running' &&
              told(cloud) === state.why,
          }),
          story('every start of Connect breaks', {
            steps: [
              Story.control('connectProcess', 'BreakEveryStart', {}),
              Story.control('connectProcess', 'Crash', {}),
            ],
            expect: (_, { cloud }) =>
              told(cloud).includes('it is broken on purpose'),
          }),
          story('the internet goes away', {
            steps: [Story.control('network', 'GoOffline', {}), checks],
            expect: ({ state, children }) =>
              state._tag === 'SignedIn' &&
              children.connect[0]?.state._tag === 'Running',
          }),
        ],
      }),
      story.child('connect', FIRST, connectStories),
      story('the sign-in changes', {
        next: [
          story('Ada stops this computer', {
            steps: [Story.control('cloud', 'StopComputers', {}), checks],
            expect: ({ model, state, children }) =>
              state._tag === 'SignedOut' &&
              state.why?.includes('stopped') === true &&
              model.computerId !== null &&
              children.connect.length === 0,
            next: [
              story('Ada signs in on it again', {
                steps: [signedIn],
                expect: ({ state, children }) =>
                  state._tag === 'SignedIn' &&
                  children.connect[0]?.state._tag === 'Running',
              }),
            ],
          }),
          story('Grace signs in, while a newer Connect does not download', {
            steps: [
              Story.control('downloads', 'DamageDownloads', {}),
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
          story('Ada signs it out from another device', {
            steps: [Story.control('signIn', 'EndSignIn', {}), checks],
            expect: ({ state, children }) =>
              state._tag === 'SignedOut' &&
              state.why !== null &&
              children.connect.length === 0,
          }),
        ],
      }),
    ],
  }),
  story('Starts signed in, while there is no internet', {
    steps: [signedIn, Story.control('network', 'GoOffline', {})],
    expect: ({ state, children }) =>
      state._tag === 'SignedIn' && children.connect.length === 0,
    next: [
      story('the internet comes back', {
        steps: [Story.control('network', 'ComeBack', {})],
        expect: ({ children }) => children.connect[0]?.state._tag === 'Running',
      }),
    ],
  }),
  story('Starts signed in, while downloads arrive damaged', {
    steps: [signedIn, Story.control('downloads', 'DamageDownloads', {})],
    expect: ({ model, children }, { cloud }) =>
      children.connect.length === 0 &&
      model.downloadFailed !== null &&
      told(cloud) === model.downloadFailed,
    next: [
      story('the internet goes away before one arrives', {
        steps: [Story.control('network', 'GoOffline', {})],
        expect: ({ model }) =>
          model.downloadFailed?.includes('there is no internet') === true,
      }),
      story('they arrive well again', {
        steps: [Story.control('downloads', 'LetDownloadsArrive', {})],
        expect: ({ children }, { cloud }) =>
          children.connect[0]?.state._tag === 'Running' &&
          told(cloud) === 'all good',
      }),
    ],
  }),
  story('Starts signed in, after Connect came to need a newer Launcher', {
    steps: [signedIn, Story.control('cloud', 'NeedNewerLauncher', {})],
    expect: ({ state, children }, { cloud }) =>
      state._tag === 'Outdated' &&
      children.connect.length === 0 &&
      told(cloud) === state.why,
  }),
  story('Starts signed in, after Cloud released a major', {
    steps: [signedIn, Story.control('cloud', 'ReleaseMajor', {})],
    expect: ({ state }) =>
      state._tag === 'Outdated' &&
      state.why.includes('npx @kestack/connect@latest'),
  }),
];
