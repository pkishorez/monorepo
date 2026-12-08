import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { fakeSignIn } from '@kestack/auth-toolkit/fake';
import { Fake } from '@kestack/kabuki/fake';
import { Computers, type Listing } from '../contract/index.ts';

const FakeComputer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  online: Schema.Boolean,
});

const ComputersFakeState = Schema.Struct({
  accounts: Schema.Record(Schema.String, Schema.Array(FakeComputer)),
  cloud: Schema.Literals(['answering', 'slow', 'unreachable']),
});
type ComputersFakeState = typeof ComputersFakeState.Type;

const Machine = Schema.Struct({ email: Schema.String, name: Schema.String });
type Machine = typeof Machine.Type;

const accountOf = (email: string) =>
  fakeSignIn(email.trim(), '')?.user.id ?? null;

const idOf = (name: string) => name.trim().toLowerCase().replace(/\s+/g, '-');

const reported = (
  state: SubscriptionRef.SubscriptionRef<ComputersFakeState>,
  { email, name }: Machine,
  online: boolean,
) =>
  SubscriptionRef.updateEffect(state, (now) => {
    const account = accountOf(email);
    if (account === null)
      return Effect.fail(
        `Only an email at kestack.test signs in here, not ${email.trim()}.`,
      );
    const id = idOf(name);
    if (id === '') return Effect.fail('A Computer needs a name.');
    const listed = now.accounts[account] ?? [];
    const others = listed.filter((computer) => computer.id !== id);
    if (!online && others.length === listed.length)
      return Effect.fail(`${name.trim()} is not connected to ${email.trim()}.`);
    const reported = { id, name: name.trim(), online };
    return Effect.succeed({
      ...now,
      accounts: {
        ...now.accounts,
        [account]:
          others.length === listed.length
            ? [...listed, reported]
            : listed.map((computer) =>
                computer.id === id ? reported : computer,
              ),
      },
    });
  });

const UNREACHABLE =
  'Could not reach Connect Cloud at https://connect.fake. Check your connection.';

const sameListing = (one: Listing, other: Listing) =>
  JSON.stringify(one) === JSON.stringify(other);

const listingOf = (
  { accounts, cloud }: ComputersFakeState,
  account: string,
): Listing =>
  cloud === 'unreachable'
    ? { _tag: 'Unreachable', reason: UNREACHABLE }
    : { _tag: 'Listed', computers: accounts[account] ?? [] };

export const computers = Fake.make({
  name: 'computers',
  state: ComputersFakeState,
  initial: { accounts: {}, cloud: 'answering' },
  controls: {
    ConnectComputer: Fake.control(
      ComputersFakeState,
      Machine.annotate({
        description:
          'Runs `npx @kestack/connect serve` on a machine called name, signed in as the account at email: its first Heartbeat lists it, online, at once.',
      }),
      (machine, state) => reported(state, machine, true),
    ),
    StopComputer: Fake.control(
      ComputersFakeState,
      Machine.annotate({
        description:
          'Stops ke-connect on a Computer already connected to the account at email: Connect Cloud lists it offline.',
      }),
      (machine, state) => reported(state, machine, false),
    ),
    SetCloud: Fake.control(
      ComputersFakeState,
      Schema.Struct({
        cloud: Schema.Literals(['answering', 'slow', 'unreachable']),
      }).annotate({
        description:
          'Makes Connect Cloud slow, so no list of Computers comes back until it answers again, or unreachable, so every list fails until it answers.',
      }),
      ({ cloud }, state) =>
        SubscriptionRef.update(state, (now) => ({ ...now, cloud })),
    ),
  },
  layer: (state) =>
    Layer.succeed(
      Computers,
      Computers.of({
        of: (account) =>
          SubscriptionRef.changes(state).pipe(
            Stream.filter(({ cloud }) => cloud !== 'slow'),
            Stream.map((now) => listingOf(now, account)),
            Stream.changesWith(sameListing),
          ),
      }),
    ),
});
