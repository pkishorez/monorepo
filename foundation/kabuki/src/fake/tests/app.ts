import {
  Context,
  Effect,
  Layer,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import { Actor } from '../../core/index.ts';
import { Fake, FakeWorld, Scene, Step } from '../index.ts';
import type { Opening } from '../types.ts';

const Signed = Schema.Struct({
  checked: Schema.Boolean,
  user: Schema.NullOr(Schema.String),
});

export class Accounts extends Context.Service<
  Accounts,
  { readonly changes: Stream.Stream<typeof Signed.Type> }
>()('test/Accounts') {}

export const remembered: {
  last: typeof Signed.Type | undefined;
  builds: Array<{ readonly playing: boolean }>;
} = { last: undefined, builds: [] };

export const accounts = Fake.make({
  name: 'accounts',
  state: Signed,
  initial: { checked: false, user: null },
  controls: {
    EndSignIn: Fake.control(Signed, Schema.Struct({}), (_, state) =>
      SubscriptionRef.set(state, { checked: true, user: null }),
    ),
    SignInAs: Fake.control(
      Signed,
      Schema.Struct({ name: Schema.String }),
      ({ name }, state) =>
        SubscriptionRef.set(state, { checked: true, user: name }),
    ),
    SignOut: Fake.control(Signed, Schema.Struct({}), (_, state) =>
      Effect.gen(function* () {
        if ((yield* SubscriptionRef.get(state)).user === null)
          return yield* Effect.fail('nobody is signed in');
        yield* SubscriptionRef.set(state, { checked: true, user: null });
      }),
    ),
  },
  layer: (state) =>
    Layer.effect(
      Accounts,
      Effect.gen(function* () {
        const playing = yield* FakeWorld.Playing;
        remembered.builds.push({ playing });
        if (!playing && remembered.last)
          yield* SubscriptionRef.set(state, remembered.last);
        yield* SubscriptionRef.changes(state).pipe(
          Stream.runForEach((now) =>
            Effect.sync(() => void (remembered.last = now)),
          ),
          Effect.forkScoped,
        );
        return { changes: SubscriptionRef.changes(state) };
      }),
    ),
});

const Account = Actor.define('Account', {
  input: { user: Schema.String },
  model: { nickname: Schema.String },
  message: { Nicknamed: { nickname: Schema.NonEmptyString } },
});
export const AccountLive = Account.build({
  init: ({ user }) => ({ model: { nickname: user } }),
  on: { Nicknamed: ({ nickname }) => ({ model: { nickname } }) },
});

const Computer = Actor.define('Computer', {
  input: { name: Schema.String },
  model: { name: Schema.String, locked: Schema.Boolean },
  message: { Locked: {} },
});
export const ComputerLive = Computer.build({
  init: ({ name }) => ({ model: { name, locked: false } }),
  on: { Locked: () => ({ model: { locked: true } }) },
});

const Device = Actor.define('Device', {
  requires: [Accounts],
  model: { computers: Schema.Array(Schema.String) },
  state: { Checking: {}, SignedOut: {}, SignedIn: { user: Schema.String } },
  message: {
    Seen: { checked: Schema.Boolean, user: Schema.NullOr(Schema.String) },
    Added: { name: Schema.String },
  },
});
export const DeviceLive = Device.build({
  init: () => ({ model: { computers: [] }, state: { _tag: 'Checking' } }),
  workers: {
    follow: {
      run: (self) =>
        Effect.gen(function* () {
          const { changes } = yield* Accounts;
          yield* Stream.runForEach(changes, ({ checked, user }) =>
            self.send({ _tag: 'Seen', checked, user }),
          );
        }),
    },
  },
  on: {
    Seen: ({ checked, user }) => ({
      state: !checked
        ? { _tag: 'Checking' }
        : user === null
          ? { _tag: 'SignedOut' }
          : { _tag: 'SignedIn', user },
    }),
  },
  states: {
    SignedIn: {
      children: {
        account: Actor.child(AccountLive, {
          input: ({ state }) => ({ user: state.user }),
        }),
        computers: Actor.child(ComputerLive, {
          each: ({ model }) => model.computers,
          input: (_, name) => ({ name }),
        }),
      },
      on: {
        Added: ({ name }, { model }) => ({
          model: { computers: [...model.computers, name] },
        }),
      },
    },
  },
});

export const device = Scene.for(DeviceLive);
export const account = Scene.for(AccountLive);
export const computer = Scene.for(ComputerLive);

export const accountScenes = [
  account('picks a nickname', {
    steps: [account.send({ _tag: 'Nicknamed', nickname: 'Countess' })],
    expect: (one) => one.model.nickname === 'Countess',
  }),
];

export const computerScenes = [
  computer('locks it', {
    steps: [computer.send({ _tag: 'Locked' })],
    expect: (one) => one.model.locked,
  }),
];

const firstTime = device.opens('The user opens the app', {
  expect: (one) => one._tag === 'Checking',
  next: [
    device('has never signed in', {
      steps: [Step.control('accounts', 'EndSignIn', {})],
      expect: (one) => one._tag === 'SignedOut',
    }),
    device('signs in as Ada', {
      steps: [Step.control('accounts', 'SignInAs', { name: 'Ada' })],
      expect: (one) => one._tag === 'SignedIn' && one.state.user === 'Ada',
      next: [
        device.child('account', accountScenes),
        device('adds a Mac', {
          steps: [device.send({ _tag: 'Added', name: 'mac' })],
          expect: (one) =>
            one._tag === 'SignedIn' && one.children.computers.length === 1,
          next: [device.child('computers', 'mac', computerScenes)],
        }),
      ],
    }),
  ],
});

const byAda = device.opens('Ada opens the app', {
  steps: [Step.control('accounts', 'SignInAs', { name: 'Ada' })],
  expect: (one) => one._tag === 'SignedIn' && one.state.user === 'Ada',
  next: [
    device('sees her account', {
      expect: (one) =>
        one._tag === 'SignedIn' &&
        one.children.account.model.nickname === 'Ada',
    }),
  ],
});

export const scenes = [firstTime, byAda];

export const worldOf = (openings: ReadonlyArray<Opening> = scenes) =>
  FakeWorld.make([accounts], { scenes: openings });
