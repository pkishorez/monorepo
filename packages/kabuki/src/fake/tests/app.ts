import {
  Context,
  Effect,
  Layer,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import { Actor } from '../../core/index.ts';
import { Fake, FakeWorld, Story } from '../index.ts';
import type { Opening } from '../types.ts';

/*
 * The app the Story tests play, shaped as Connect's is.
 *
 * - accounts  who is signed in, and whether the app has been told yet: it
 *             holds the app in Checking until a control answers. It
 *             remembers who it last knew, as a page load would, and loads
 *             it as it is built, unless it is built to play a Story.
 * - Device    the root: Checking, SignedOut or SignedIn; signed in, its
 *             `account`, and one of `computers` per name it was given.
 * - stories   two openings: the app opened for the first time, on to
 *             locking a computer; and opened by Ada, signed in already.
 */

const Signed = Schema.Struct({
  checked: Schema.Boolean,
  user: Schema.NullOr(Schema.String),
});

export class Accounts extends Context.Service<
  Accounts,
  { readonly changes: Stream.Stream<typeof Signed.Type> }
>()('test/Accounts') {}

/** What `accounts` remembers across builds, as a browser's storage would; and each build, whether it was to play a Story. */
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

export const device = Story.for(DeviceLive);
export const account = Story.for(AccountLive);
export const computer = Story.for(ComputerLive);

export const accountStories = [
  account('picks a nickname', {
    steps: [account.send({ _tag: 'Nicknamed', nickname: 'Countess' })],
    expect: (one) => one.model.nickname === 'Countess',
  }),
];

export const computerStories = [
  computer('locks it', {
    steps: [computer.send({ _tag: 'Locked' })],
    expect: (one) => one.model.locked,
  }),
];

const firstTime = device('The user opens the app', {
  expect: (one) => one._tag === 'Checking',
  next: [
    device('has never signed in', {
      steps: [Story.control('accounts', 'EndSignIn', {})],
      expect: (one) => one._tag === 'SignedOut',
    }),
    device('signs in as Ada', {
      steps: [Story.control('accounts', 'SignInAs', { name: 'Ada' })],
      expect: (one) => one._tag === 'SignedIn' && one.state.user === 'Ada',
      next: [
        device.child('account', accountStories),
        device('adds a Mac', {
          steps: [device.send({ _tag: 'Added', name: 'mac' })],
          expect: (one) =>
            one._tag === 'SignedIn' && one.children.computers.length === 1,
          next: [device.child('computers', 'mac', computerStories)],
        }),
      ],
    }),
  ],
});

const byAda = device('Ada opens the app', {
  steps: [Story.control('accounts', 'SignInAs', { name: 'Ada' })],
  expect: (one) => one._tag === 'SignedIn' && one.state.user === 'Ada',
  next: [
    device('sees her account', {
      expect: (one) =>
        one._tag === 'SignedIn' &&
        one.children.account.model.nickname === 'Ada',
    }),
  ],
});

export const stories = [firstTime, byAda];

/** A world of the app's one Fake, with its openings. */
export const worldOf = (openings: ReadonlyArray<Opening> = stories) =>
  FakeWorld.make([accounts], { stories: openings });
