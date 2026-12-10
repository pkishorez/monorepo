import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { fakeSignIn } from '@kestack/auth-toolkit/fake';
import { Fake } from '@kestack/kabuki/fake';
import { Tabs } from '../contract/index.ts';

const TabsFakeState = Schema.Struct({
  last: Schema.Record(Schema.String, Schema.String),
});

export const tabs = Fake.make({
  name: 'tabs',
  state: TabsFakeState,
  initial: { last: {} },
  controls: {
    LeftOn: Fake.control(
      TabsFakeState,
      Schema.Struct({ email: Schema.String, tab: Schema.String }).annotate({
        description:
          'The account at email last left Connect on this browser on a tab, by its id: plugin:<name>, local:<computer id>:<name>, or computers.',
      }),
      ({ email, tab }, state) => {
        const account = fakeSignIn(email.trim(), '')?.user.id;
        return account === undefined
          ? Effect.fail(
              `Only an email at kestack.test signs in here, not ${email.trim()}.`,
            )
          : SubscriptionRef.update(state, (now) => ({
              last: { ...now.last, [account]: tab },
            }));
      },
    ),
  },
  layer: (state) =>
    Layer.succeed(
      Tabs,
      Tabs.of({
        last: (account) =>
          Effect.map(
            SubscriptionRef.get(state),
            ({ last }) => last[account] ?? null,
          ),
        keep: (account, tab) =>
          SubscriptionRef.update(state, (now) => ({
            last: { ...now.last, [account]: tab },
          })),
      }),
    ),
});
