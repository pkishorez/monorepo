import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { fakeSignIn } from '@kestack/auth-toolkit/fake';
import { Tidy } from '@kestack/connect-protocol/frame';
import { Fake } from '@kestack/kabuki/fake';
import { Doors } from '../contract/index.ts';

const Sent = Schema.Struct({ plugin: Schema.String, plan: Tidy });
type Sent = typeof Sent.Type;

const Answering = Schema.Literals(['answering', 'unreachable']);

const DoorsFakeState = Schema.Struct({
  doors: Schema.Array(
    Schema.Struct({
      plugin: Schema.String,
      accounts: Schema.Array(Schema.String),
    }),
  ),
  owed: Schema.Array(Sent),
  delivered: Schema.Array(Sent),
  answering: Answering,
});
type DoorsFakeState = typeof DoorsFakeState.Type;

type Ref = SubscriptionRef.SubscriptionRef<DoorsFakeState>;

const sorted = (ids: ReadonlyArray<string>) => [...new Set(ids)].sort();

const slotOf = ({ plugin, plan }: Sent) =>
  `${plugin}/${plan._tag === 'Accounts' ? '' : plan.account}`;

const same = (one: Sent, other: Sent) =>
  JSON.stringify(one) === JSON.stringify(other);

const handed = (now: DoorsFakeState, sent: Sent): DoorsFakeState => {
  const { plugin, plan } = sent;
  const doors =
    plan._tag === 'Computers'
      ? now.doors
      : now.doors.flatMap((door) => {
          if (door.plugin !== plugin) return [door];
          const accounts = door.accounts.filter((id) => plan.keep.includes(id));
          return accounts.length === 0 ? [] : [{ plugin, accounts }];
        });
  return {
    ...now,
    doors,
    owed: now.owed.filter((each) => !same(each, sent)),
    delivered: [...now.delivered, sent],
  };
};

const sending = (now: DoorsFakeState, sent: Sent): DoorsFakeState =>
  now.answering === 'answering'
    ? handed(now, sent)
    : {
        ...now,
        owed: [
          ...now.owed.filter((each) => slotOf(each) !== slotOf(sent)),
          sent,
        ],
      };

const lastIn = (now: DoorsFakeState, sent: Sent) =>
  [...now.delivered, ...now.owed]
    .filter((each) => slotOf(each) === slotOf(sent))
    .at(-1);

const opened = (
  now: DoorsFakeState,
  plugin: string,
  account: string,
): DoorsFakeState => {
  const found = now.doors.find((door) => door.plugin === plugin);
  return {
    ...now,
    doors: [
      ...now.doors.filter((door) => door.plugin !== plugin),
      { plugin, accounts: sorted([...(found?.accounts ?? []), account]) },
    ],
  };
};

const changed = (state: Ref, change: (now: DoorsFakeState) => DoorsFakeState) =>
  SubscriptionRef.update(state, change);

export const doors = Fake.make({
  name: 'doors',
  state: DoorsFakeState,
  initial: { doors: [], owed: [], delivered: [], answering: 'answering' },
  controls: {
    OpenedBefore: Fake.control(
      DoorsFakeState,
      Schema.Struct({ email: Schema.String, app: Schema.String }).annotate({
        description:
          'This browser opened the app’s page before, signed in as the account at email, so its door keeps that account’s offline copy.',
      }),
      ({ email, app }, state) => {
        const account = fakeSignIn(email.trim(), '')?.user.id;
        return account === undefined
          ? Effect.fail(
              `Only an email at kestack.test signs in here, not ${email.trim()}.`,
            )
          : changed(state, (now) => opened(now, app, account));
      },
    ),
    SetDoors: Fake.control(
      DoorsFakeState,
      Schema.Struct({ answering: Answering }).annotate({
        description:
          'Makes every app door unreachable, so each Plan waits, owed, until the doors answer again and take them.',
      }),
      ({ answering }, state) =>
        changed(state, (now) =>
          now.owed.reduce(sending, { ...now, answering }),
        ),
    ),
  },
  layer: (state) =>
    Layer.succeed(
      Doors,
      Doors.of({
        known: (account) =>
          SubscriptionRef.changes(state).pipe(
            Stream.map((now) =>
              now.doors
                .filter(({ accounts }) => accounts.includes(account))
                .map(({ plugin }) => plugin)
                .sort(),
            ),
            Stream.changesWith((one, other) => one.join() === other.join()),
          ),
        opened: (plugin, account) =>
          changed(state, (now) => opened(now, plugin, account)),
        keepAccounts: (keep) =>
          changed(state, (now) =>
            now.doors
              .filter(({ accounts }) =>
                accounts.some((id) => !keep.includes(id)),
              )
              .map(({ plugin, accounts }): Sent => ({
                plugin,
                plan: {
                  _tag: 'Accounts',
                  keep: sorted(accounts.filter((id) => keep.includes(id))),
                },
              }))
              .reduce(sending, now),
          ),
        keepComputers: (plugin, account, keep) =>
          changed(state, (now) => {
            const sent: Sent = {
              plugin,
              plan: { _tag: 'Computers', account, keep: sorted(keep) },
            };
            const door = now.doors.find((each) => each.plugin === plugin);
            const last = lastIn(now, sent);
            return door === undefined ||
              !door.accounts.includes(account) ||
              (last !== undefined && same(last, sent))
              ? now
              : sending(now, sent);
          }),
        keepCode: () =>
          SubscriptionRef.changes(state).pipe(
            Stream.filter(({ answering }) => answering === 'answering'),
            Stream.runHead,
            Effect.asVoid,
          ),
      }),
    ),
});
