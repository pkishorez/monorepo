import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { fakeSignIn } from '@kestack/auth-toolkit/fake';
import { Fake } from '@kestack/kabuki/fake';
import {
  type Change,
  ChangeRefused,
  Computers,
  type Listing,
} from '../contract/index.ts';
import { CATALOG } from './catalog.ts';

const Status = Schema.Literals([
  'Preparing',
  'Starting',
  'Ready',
  'Failed',
  'Stopped',
]);
type Status = typeof Status.Type;

const FakeInstance = Schema.Struct({
  plugin: Schema.String,
  name: Schema.String,
  runner: Schema.Literals(['process', 'docker']),
  running: Schema.Boolean,
  status: Schema.NullOr(Status),
  line: Schema.NullOr(Schema.String),
});
type FakeInstance = typeof FakeInstance.Type;

const FakeLocal = Schema.Struct({
  name: Schema.String,
  title: Schema.String,
  about: Schema.String,
  hash: Schema.String,
});

const FakeComputer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  displayName: Schema.NullOr(Schema.String),
  online: Schema.Boolean,
  lastSeen: Schema.Number,
  instances: Schema.Array(FakeInstance),
  locals: Schema.Array(FakeLocal),
});
type FakeComputer = typeof FakeComputer.Type;

const Cloud = Schema.Literals(['answering', 'slow', 'unreachable']);

const Pace = Schema.Literals(['quick', 'held']);
type Pace = typeof Pace.Type;

const ComputersFakeState = Schema.Struct({
  accounts: Schema.Record(Schema.String, Schema.Array(FakeComputer)),
  cloud: Cloud,
  pace: Pace,
});
type ComputersFakeState = typeof ComputersFakeState.Type;

type Ref = SubscriptionRef.SubscriptionRef<ComputersFakeState>;

const Machine = Schema.Struct({ email: Schema.String, name: Schema.String });
type Machine = typeof Machine.Type;

const NAME = /^[a-z0-9-]+$/;

const UNREACHABLE =
  'Could not reach Connect Cloud at https://connect.fake. Check your connection.';

const accountOf = (email: string) =>
  fakeSignIn(email.trim(), '')?.user.id ?? null;

const idOf = (name: string) => name.trim().toLowerCase().replace(/\s+/g, '-');

const fnv1a = (text: string) =>
  Array.from(text).reduce(
    (hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0,
    2166136261,
  );

const localHashOf = (computer: string, name: string) =>
  Array.from({ length: 8 }, (_, round) =>
    fnv1a(`${computer}/${name}#${round}`).toString(16).padStart(8, '0'),
  ).join('');

const titleOf = (plugin: string) =>
  CATALOG.find((entry) => entry.name === plugin)?.title ?? plugin;

const startedAs = (pace: Pace): Status =>
  pace === 'quick' ? 'Ready' : 'Preparing';

const defaultsOn = (pace: Pace): ReadonlyArray<FakeInstance> =>
  CATALOG.filter((entry) => entry.enabledByDefault).map((entry) => ({
    plugin: entry.name,
    name: 'default',
    runner: 'process',
    running: true,
    status: startedAs(pace),
    line: null,
  }));

const onAccount = (
  state: Ref,
  email: string,
  change: (
    listed: ReadonlyArray<FakeComputer>,
    now: ComputersFakeState,
  ) => Effect.Effect<ReadonlyArray<FakeComputer>, string>,
) =>
  SubscriptionRef.updateEffect(state, (now) => {
    const account = accountOf(email);
    if (account === null)
      return Effect.fail(
        `Only an email at kestack.test signs in here, not ${email.trim()}.`,
      );
    return Effect.map(change(now.accounts[account] ?? [], now), (listed) => ({
      ...now,
      accounts: { ...now.accounts, [account]: listed },
    }));
  });

const onComputer = (
  listed: ReadonlyArray<FakeComputer>,
  name: string,
  change: (computer: FakeComputer) => Effect.Effect<FakeComputer, string>,
) => {
  const found = listed.find((computer) => computer.id === idOf(name));
  return found === undefined
    ? Effect.fail(`${name.trim()} is not connected.`)
    : Effect.map(change(found), (changed) =>
        listed.map((computer) => (computer === found ? changed : computer)),
      );
};

const reported = (state: Ref, { email, name }: Machine, online: boolean) =>
  onAccount(state, email, (listed, now) => {
    const id = idOf(name);
    if (id === '') return Effect.fail('A Computer needs a name.');
    const found = listed.find((computer) => computer.id === id);
    if (found === undefined && !online)
      return Effect.fail(`${name.trim()} is not connected to ${email.trim()}.`);
    if (found === undefined)
      return Effect.succeed([
        ...listed,
        {
          id,
          name: name.trim(),
          displayName: null,
          online: true,
          lastSeen: Date.now(),
          instances: defaultsOn(now.pace),
          locals: [],
        },
      ]);
    return Effect.succeed(
      listed.map((computer) =>
        computer === found
          ? {
              ...computer,
              online,
              lastSeen: online ? Date.now() : computer.lastSeen,
            }
          : computer,
      ),
    );
  });

const InstanceReport = Schema.Struct({
  email: Schema.String,
  computer: Schema.String,
  plugin: Schema.String,
  instance: Schema.String,
  status: Status,
  line: Schema.NullOr(Schema.String),
});

const sameListing = (one: Listing, other: Listing) =>
  JSON.stringify(one) === JSON.stringify(other);

const listedStatus = (instance: FakeInstance) => {
  switch (instance.status) {
    case null:
      return null;
    case 'Preparing':
    case 'Stopped':
      return { _tag: instance.status };
    case 'Starting':
      return { _tag: 'Starting' as const, line: instance.line };
    case 'Ready':
      return instance.line === null
        ? { _tag: 'Ready' as const }
        : { _tag: 'Ready' as const, line: instance.line };
    case 'Failed':
      return {
        _tag: 'Failed' as const,
        why: instance.line ?? 'It stopped on its own.',
      };
  }
};

const listingOf = (
  { accounts, cloud }: ComputersFakeState,
  account: string,
): Listing =>
  cloud === 'unreachable'
    ? { _tag: 'Unreachable', reason: UNREACHABLE }
    : {
        _tag: 'Listed',
        catalog: CATALOG.map(
          ({ name, title, about, hash, line, minConnect }) => ({
            name,
            title,
            about,
            hash,
            line,
            minConnect,
          }),
        ),
        computers: (accounts[account] ?? []).map((computer) => ({
          id: computer.id,
          name: computer.displayName ?? computer.name,
          reported: computer.name,
          online: computer.online,
          lastSeen: computer.lastSeen,
          outdated: false,
          locals: computer.locals,
          instances: computer.instances.map((instance) => ({
            plugin: instance.plugin,
            name: instance.name,
            runner: instance.runner,
            running: instance.running,
            status: listedStatus(instance),
          })),
        })),
      };

const knows = (computer: FakeComputer, plugin: string) =>
  CATALOG.some((entry) => entry.name === plugin) ||
  computer.locals.some((local) => local.name === plugin);

const changedOn = (
  computer: FakeComputer,
  change: Change,
  pace: Pace,
): Effect.Effect<FakeComputer | null, string> => {
  if (change._tag === 'Rename')
    return Effect.succeed({ ...computer, displayName: change.displayName });
  if (change._tag === 'Remove') return Effect.succeed(null);
  if (!knows(computer, change.plugin))
    return Effect.fail(`Connect Cloud doesn't offer ${change.plugin}.`);
  const found = computer.instances.find(
    (instance) =>
      instance.plugin === change.plugin && instance.name === change.name,
  );
  const title = titleOf(change.plugin);
  if (change._tag === 'Add') {
    if (!NAME.test(change.name))
      return Effect.fail(
        `Use lowercase letters, digits and dashes for a name, not “${change.name}”.`,
      );
    if (found !== undefined)
      return Effect.fail(
        `${title} already has an Instance called ${change.name} on ${computer.displayName ?? computer.name}.`,
      );
    return Effect.succeed({
      ...computer,
      instances: [
        ...computer.instances,
        {
          plugin: change.plugin,
          name: change.name,
          runner: change.runner,
          running: true,
          status: computer.online ? startedAs(pace) : null,
          line: null,
        },
      ],
    });
  }
  if (found === undefined)
    return Effect.fail(
      `${title} has no Instance called ${change.name} any more.`,
    );
  if (change._tag === 'Delete')
    return Effect.succeed({
      ...computer,
      instances: computer.instances.filter((instance) => instance !== found),
    });
  const running = change._tag === 'Start';
  const status: Status | null = !computer.online
    ? found.status
    : running
      ? startedAs(pace)
      : pace === 'quick'
        ? 'Stopped'
        : found.status;
  return Effect.succeed({
    ...computer,
    instances: computer.instances.map((instance) =>
      instance === found
        ? { ...instance, running, status, line: null }
        : instance,
    ),
  });
};

const answered = (state: Ref) =>
  Stream.runHead(
    Stream.filter(
      SubscriptionRef.changes(state),
      ({ cloud }) => cloud !== 'slow',
    ),
  );

const changed = (state: Ref, account: string, change: Change) =>
  Effect.gen(function* () {
    yield* answered(state);
    yield* SubscriptionRef.updateEffect(state, (now) => {
      if (now.cloud === 'unreachable') return Effect.fail(UNREACHABLE);
      const listed = now.accounts[account] ?? [];
      const found = listed.find((computer) => computer.id === change.computer);
      if (found === undefined)
        return Effect.fail('Connect Cloud no longer lists this Computer.');
      return Effect.map(changedOn(found, change, now.pace), (next) => ({
        ...now,
        accounts: {
          ...now.accounts,
          [account]:
            next === null
              ? listed.filter((computer) => computer !== found)
              : listed.map((computer) =>
                  computer === found ? next : computer,
                ),
        },
      }));
    });
  }).pipe(Effect.mapError((reason) => new ChangeRefused({ reason })));

export const computers = Fake.make({
  name: 'computers',
  state: ComputersFakeState,
  initial: { accounts: {}, cloud: 'answering', pace: 'quick' },
  controls: {
    ConnectComputer: Fake.control(
      ComputersFakeState,
      Machine.annotate({
        description:
          'Runs `npx @kestack/connect serve` on a machine called name, signed in as the account at email: its first Heartbeat lists it, online, running the default Instance of every Plugin enabled by default.',
      }),
      (machine, state) => reported(state, machine, true),
    ),
    StopComputer: Fake.control(
      ComputersFakeState,
      Machine.annotate({
        description:
          'Stops ke-connect on a Computer already connected to the account at email: Connect Cloud lists it offline, seen when it last reported.',
      }),
      (machine, state) => reported(state, machine, false),
    ),
    AddLocalPlugin: Fake.control(
      ComputersFakeState,
      Schema.Struct({
        email: Schema.String,
        computer: Schema.String,
        name: Schema.String,
        title: Schema.String,
        about: Schema.String,
      }).annotate({
        description:
          'Runs `ke-connect plugin add` on a Computer of the account at email: its registry holds a Local Plugin called name, listed with its title and what it is about, with no Instance yet.',
      }),
      ({ email, computer, name, title, about }, state) =>
        onAccount(state, email, (listed) =>
          onComputer(listed, computer, (found) =>
            found.locals.some((local) => local.name === name)
              ? Effect.fail(`${found.name} already has ${name}.`)
              : Effect.succeed({
                  ...found,
                  locals: [
                    ...found.locals,
                    { name, title, about, hash: localHashOf(found.id, name) },
                  ],
                }),
          ),
        ),
    ),
    ReportStatus: Fake.control(
      ComputersFakeState,
      InstanceReport.annotate({
        description:
          'ke-connect on a Computer reports one Instance’s Status in its next Heartbeat, with its Status Line, or why it failed.',
      }),
      ({ email, computer, plugin, instance, status, line }, state) =>
        onAccount(state, email, (listed) =>
          onComputer(listed, computer, (found) =>
            found.instances.some(
              (each) => each.plugin === plugin && each.name === instance,
            )
              ? Effect.succeed({
                  ...found,
                  instances: found.instances.map((each) =>
                    each.plugin === plugin && each.name === instance
                      ? { ...each, status, line }
                      : each,
                  ),
                })
              : Effect.fail(`${found.name} has no ${plugin}/${instance}.`),
          ),
        ),
    ),
    SetPace: Fake.control(
      ComputersFakeState,
      Schema.Struct({ pace: Pace }).annotate({
        description:
          'How a Computer brings an Instance up: quick, Ready at once, or held, Preparing until ReportStatus says otherwise.',
      }),
      ({ pace }, state) =>
        SubscriptionRef.update(state, (now) => ({ ...now, pace })),
    ),
    SetCloud: Fake.control(
      ComputersFakeState,
      Schema.Struct({ cloud: Cloud }).annotate({
        description:
          'Makes Connect Cloud slow, so no list of Computers and no change comes back until it answers again, or unreachable, so every list and change fails until it answers.',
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
        change: (account, change) => changed(state, account, change),
      }),
    ),
});
