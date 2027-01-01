import { Effect, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import type { CacheStorage } from '../client/browser/index.js';
import { accountsOver } from './layer.js';
import { FAKE_DOMAIN, fakeUser } from './token.js';

const BLANK_SIGNS_IN_AS = `you@${FAKE_DOMAIN}`;

const User = Schema.Struct({
  id: Schema.String,
  email: Schema.String,
  name: Schema.String,
  signIn: Schema.optionalKey(Schema.Int),
});
type User = typeof User.Type;

export const SignInState = Schema.Struct({
  accounts: Schema.Array(User),
  active: Schema.NullOr(Schema.String),
  asking: Schema.NullOr(
    Schema.Struct({
      adding: Schema.Boolean,
    }),
  ),
  isAway: Schema.optionalKey(Schema.Boolean),
  signIns: Schema.optionalKey(Schema.Int),
});
export type SignInState = typeof SignInState.Type;

type State = SubscriptionRef.SubscriptionRef<SignInState>;

const initial: SignInState = { accounts: [], active: null, asking: null };

const userOf = (email: string, name: string): User | null => {
  const given = email.trim() || BLANK_SIGNS_IN_AS;
  return fakeUser({
    email: given.includes('@') ? given : `${given}@${FAKE_DOMAIN}`,
    name,
  });
};

const NOT_ASKING = 'No sign-in is asking who.';

interface Who {
  readonly email: string;
  readonly name: string;
}

const signedInAs = (now: SignInState, user: User): SignInState => {
  const signIn = (now.signIns ?? 0) + 1;
  return {
    ...now,
    accounts: [
      ...now.accounts.filter(({ id }) => id !== user.id),
      { ...user, signIn },
    ],
    active: user.id,
    asking: null,
    signIns: signIn,
  };
};

const refusal = (email: string) =>
  `Only an email at @${FAKE_DOMAIN} signs in here, not ${email.trim()}.`;

const startingAs = ({ email, name }: Who): SignInState => {
  const user = userOf(email, name);
  if (user === null) throw new Error(refusal(email));
  return signedInAs(initial, user);
};

const withUser = (
  now: SignInState,
  { email, name }: Who,
): Effect.Effect<SignInState, string> => {
  const user = userOf(email, name);
  return user === null
    ? Effect.fail(refusal(email))
    : Effect.succeed(signedInAs(now, user));
};

export const signInAs = (state: State, who: Who) =>
  SubscriptionRef.updateEffect(state, (now) =>
    now.asking === null ? Effect.fail(NOT_ASKING) : withUser(now, who),
  );

export const signInElsewhere = (state: State, who: Who) =>
  SubscriptionRef.updateEffect(state, (now) => withUser(now, who));

export const cancel = (state: State) =>
  SubscriptionRef.updateEffect(state, (now) =>
    now.asking === null
      ? Effect.fail(NOT_ASKING)
      : Effect.succeed({ ...now, asking: null }),
  );

const NONE_ACTIVE = 'No Account is active.';

export const endSignIn = (state: State) =>
  SubscriptionRef.updateEffect(state, (now) =>
    now.active === null
      ? Effect.fail(NONE_ACTIVE)
      : Effect.succeed({
          ...now,
          accounts: now.accounts.filter(({ id }) => id !== now.active),
          active: null,
        }),
  );

export const goAway = (state: State) =>
  SubscriptionRef.update(state, (now) => ({
    ...now,
    asking: null,
    isAway: true,
  }));

export const comeBack = (state: State) =>
  SubscriptionRef.update(state, (now) => ({ ...now, isAway: false }));

export interface SignInOptions {
  /** Remembers the Accounts last signed in, as `browser`'s `cache`. */
  readonly cache?: CacheStorage | undefined;
  readonly startsAs?: Who | undefined;
}

/**
 * The Sign-in fake.
 *
 * Its Layer gives the browser's `Accounts`, a Device's `DeviceSignIn` and the
 * signing of every guarded call.
 */
export const signIn = ({ cache, startsAs }: SignInOptions = {}) =>
  Fake.make({
    name: 'signIn',
    state: SignInState,
    initial: startsAs === undefined ? initial : startingAs(startsAs),
    controls: {
      SignInAs: Fake.control(
        SignInState,
        Schema.Struct({ email: Schema.String, name: Schema.String }).annotate({
          title: 'Signs a person in',
          description:
            "Answers the sign-in the app is asking (asking set): signs in this email at kestack.test, blank for you@, and name, blank for the email's first part.",
        }),
        (who, state) => signInAs(state, who),
      ),
      SignInElsewhere: Fake.control(
        SignInState,
        Schema.Struct({ email: Schema.String, name: Schema.String }).annotate({
          title: 'Signs a person in from another program',
          description:
            'Signs this email in without the app asking, as another program on the same device does, such as a terminal; email and name as SignInAs.',
        }),
        (who, state) => signInElsewhere(state, who),
      ),
      Cancel: Fake.control(
        SignInState,
        Schema.Struct({}).annotate({
          description: 'Answers the sign-in the app is asking with nobody.',
        }),
        (_, state) => cancel(state),
      ),
      EndSignIn: Fake.control(
        SignInState,
        Schema.Struct({}).annotate({
          title: 'Ends the sign-in',
          description:
            "Ends the Active Account's Sign-in, as one that expires or is revoked from another device: the other Accounts stay signed in, none active. The app sees it at its next check, such as when the tab is shown again.",
        }),
        (_, state) => endSignIn(state),
      ),
      GoAway: Fake.control(
        SignInState,
        Schema.Struct({}).annotate({
          title: 'Makes the sign-in service unreachable',
          description:
            'The sign-in service can’t be reached: a check fails, and so does a sign-in, the one being asked included.',
        }),
        (_, state) => goAway(state),
      ),
      ComeBack: Fake.control(
        SignInState,
        Schema.Struct({}).annotate({
          title: 'Makes the sign-in service answer again',
          description: 'The sign-in service answers again.',
        }),
        (_, state) => comeBack(state),
      ),
    },
    layer: (state) => accountsOver(state, { cache }),
  });
