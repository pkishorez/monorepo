import { Schema } from 'effect';
import { Fake, Scene } from '@kestack/kabuki/fake';

export const COMPUTERS = {
  'Ada-MacBook': {
    machine: 'ada-macbook',
    launcher: '10.0.0.2',
    address: '10.0.0.3',
  },
  'Ada-Mini': {
    machine: 'ada-mini',
    launcher: '10.0.0.4',
    address: '10.0.0.5',
  },
} as const;

const NAMES = ['Ada-MacBook', 'Ada-Mini'] as const;

const Computer = Schema.Literals(NAMES);

export type Computer = typeof Computer.Type;

const Seen = Schema.Struct({
  isSignedIn: Schema.Boolean,
  isOnline: Schema.Boolean,
  isConnectRunning: Schema.Boolean,
  connectStarts: Schema.Finite,
  runs: Schema.Array(Schema.String),
});

const State = Schema.Struct({ 'Ada-MacBook': Seen, 'Ada-Mini': Seen });

const SignIn = Schema.Struct({ active: Schema.NullOr(Schema.String) });
const Net = Schema.Struct({ cut: Schema.Array(Schema.String) });
const Connect = Schema.Struct({
  running: Schema.NullOr(Schema.String),
  starts: Schema.Finite,
});
const Programs = Schema.Struct({ running: Schema.Array(Schema.String) });

const seen = (
  fakes: { readonly [fake: string]: unknown },
  name: Computer,
): typeof Seen.Type => {
  const { machine, address } = COMPUTERS[name];
  const read = <A>(schema: Schema.Codec<A, unknown>, fake: string) =>
    Schema.decodeUnknownSync(schema)(fakes[fake]);
  const connect = read(Connect, `${machine}.connectProcess`);
  return {
    isSignedIn: read(SignIn, `${machine}.signIn`).active !== null,
    isOnline: !read(Net, 'net').cut.includes(address),
    isConnectRunning: connect.running !== null,
    connectStarts: connect.starts,
    runs: read(Programs, `${machine}.processes`).running,
  };
};

const on = (
  description: string,
  steps: (
    computer: (typeof COMPUTERS)[Computer],
  ) => ReturnType<typeof Scene.control>[],
) =>
  Fake.steps(
    Schema.Struct({ computer: Computer }).annotate({ description }),
    ({ computer }) => steps(COMPUTERS[computer]),
  );

const bothLines = (
  control: 'Cut' | 'Restore' | 'HoldAnswers' | 'LetAnswersGo',
  { launcher, address }: (typeof COMPUTERS)[Computer],
) => [
  Scene.control('net', control, { host: launcher }),
  Scene.control('net', control, { host: address }),
];

export const computers = Fake.group({
  name: 'Computers',
  state: State,
  now: (fakes) => ({
    'Ada-MacBook': seen(fakes, 'Ada-MacBook'),
    'Ada-Mini': seen(fakes, 'Ada-Mini'),
  }),
  controls: {
    SignIn: Fake.steps(
      Schema.Struct({ computer: Computer, email: Schema.String }).annotate({
        description: 'Runs Connect on this Computer, signed in as this person.',
      }),
      ({ computer, email }) => [
        Scene.control(
          `${COMPUTERS[computer].machine}.signIn`,
          'SignInElsewhere',
          { email, name: '' },
        ),
      ],
    ),
    GoOffline: on('Takes this Computer off the network.', (one) => [
      ...bothLines('Cut', one),
      Scene.control(`${one.machine}.network`, 'GoOffline', {}),
    ]),
    ComeBack: on('Gives this Computer its network back.', (one) => [
      Scene.control(`${one.machine}.network`, 'ComeBack', {}),
      ...bothLines('Restore', one),
    ]),
    SlowDown: on(
      'Keeps everything asked of this Computer waiting, until it speeds up.',
      (one) => bothLines('HoldAnswers', one),
    ),
    SpeedUp: on('Lets this Computer answer at once again.', (one) =>
      bothLines('LetAnswersGo', one),
    ),
    HoldDownloads: on(
      'Keeps what this Computer downloads on its way, such as an update.',
      ({ machine }) => [
        Scene.control(`${machine}.downloads`, 'HoldDownloads', {}),
      ],
    ),
    DamageDownloads: on(
      'Damages everything this Computer downloads from now on.',
      ({ machine }) => [
        Scene.control(`${machine}.downloads`, 'DamageDownloads', {}),
      ],
    ),
    LetDownloadsArrive: on(
      'Finishes what this Computer downloads, and every later one, at once.',
      ({ machine }) => [
        Scene.control(`${machine}.downloads`, 'LetDownloadsArrive', {}),
      ],
    ),
    ChangeCode: on(
      'Changes the code of Habits, in its folder on this Computer.',
      ({ machine }) => [
        Scene.control(`${machine}.appFolders`, 'ChangeCode', {}),
      ],
    ),
    BreakBuilds: on(
      'Leaves a mistake in that code, so every build there fails.',
      ({ machine }) => [
        Scene.control(`${machine}.appFolders`, 'BreakBuilds', {}),
      ],
    ),
    FixBuilds: on('Takes the mistake out of that code.', ({ machine }) => [
      Scene.control(`${machine}.appFolders`, 'FixBuilds', {}),
    ]),
    HoldBuilds: on(
      'Keeps every build on this Computer going, until it lets them end.',
      ({ machine }) => [
        Scene.control(`${machine}.appFolders`, 'HoldBuilds', {}),
      ],
    ),
    LetBuildsEnd: on(
      'Ends the builds held, and every later one at once.',
      ({ machine }) => [
        Scene.control(`${machine}.appFolders`, 'LetBuildsEnd', {}),
      ],
    ),
    CrashApp: Fake.steps(
      Schema.Struct({
        computer: Computer,
        app: Schema.Literals(['todos', 'notes']),
      }).annotate({ description: 'Crashes an App running on this Computer.' }),
      ({ computer, app }) => [
        Scene.control(`${COMPUTERS[computer].machine}.processes`, 'Crash', {
          name: app,
        }),
      ],
    ),
  },
});
