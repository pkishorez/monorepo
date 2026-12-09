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

const FakePlugin = Schema.Struct({
  plugin: Schema.String,
  runner: Schema.Literals(['process', 'docker']),
  running: Schema.Boolean,
  status: Schema.NullOr(Status),
  line: Schema.NullOr(Schema.String),
});
type FakePlugin = typeof FakePlugin.Type;

const FakeComputer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  displayName: Schema.NullOr(Schema.String),
  online: Schema.Boolean,
  lastSeen: Schema.Number,
  plugins: Schema.Array(FakePlugin),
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

const UNREACHABLE =
  'Could not reach Cloud at https://connect.fake. Check your connection.';

const accountOf = (email: string) =>
  fakeSignIn(email.trim(), '')?.user.id ?? null;

const idOf = (name: string) => name.trim().toLowerCase().replace(/\s+/g, '-');

const titleOf = (plugin: string) =>
  CATALOG.find((entry) => entry.name === plugin)?.title ?? plugin;

const startedAs = (pace: Pace): Status =>
  pace === 'quick' ? 'Ready' : 'Preparing';

const defaultsOn = (pace: Pace): ReadonlyArray<FakePlugin> =>
  CATALOG.filter((entry) => entry.enabledByDefault).map((entry) => ({
    plugin: entry.name,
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
          plugins: defaultsOn(now.pace),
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

const StatusReport = Schema.Struct({
  email: Schema.String,
  computer: Schema.String,
  plugin: Schema.String,
  status: Status,
  line: Schema.NullOr(Schema.String),
});

const sameListing = (one: Listing, other: Listing) =>
  JSON.stringify(one) === JSON.stringify(other);

const listedStatus = (plugin: FakePlugin) => {
  switch (plugin.status) {
    case null:
      return null;
    case 'Preparing':
    case 'Stopped':
      return { _tag: plugin.status };
    case 'Starting':
      return { _tag: 'Starting' as const, line: plugin.line };
    case 'Ready':
      return plugin.line === null
        ? { _tag: 'Ready' as const }
        : { _tag: 'Ready' as const, line: plugin.line };
    case 'Failed':
      return {
        _tag: 'Failed' as const,
        why: plugin.line ?? 'It stopped on its own.',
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
        catalog: CATALOG.map(({ name, title, about, hash, line, minCli }) => ({
          name,
          title,
          about,
          hash,
          line,
          minCli,
        })),
        computers: (accounts[account] ?? []).map((computer) => ({
          id: computer.id,
          name: computer.displayName ?? computer.name,
          reported: computer.name,
          online: computer.online,
          lastSeen: computer.lastSeen,
          outdated: false,
          plugins: computer.plugins.map((plugin) => ({
            plugin: plugin.plugin,
            runner: plugin.runner,
            running: plugin.running,
            status: listedStatus(plugin),
          })),
        })),
      };

const knows = (plugin: string) =>
  CATALOG.some((entry) => entry.name === plugin);

const changedOn = (
  computer: FakeComputer,
  change: Change,
  pace: Pace,
): Effect.Effect<FakeComputer | null, string> => {
  if (change._tag === 'Rename')
    return Effect.succeed({ ...computer, displayName: change.displayName });
  if (change._tag === 'Remove') return Effect.succeed(null);
  if (!knows(change.plugin))
    return Effect.fail(`Cloud doesn't offer ${change.plugin}.`);
  const found = computer.plugins.find(
    (plugin) => plugin.plugin === change.plugin,
  );
  const title = titleOf(change.plugin);
  if (change._tag === 'TurnOn')
    return Effect.succeed({
      ...computer,
      plugins: [
        ...computer.plugins.filter((plugin) => plugin !== found),
        {
          plugin: change.plugin,
          runner: change.runner,
          running: true,
          status: computer.online ? startedAs(pace) : null,
          line: null,
        },
      ],
    });
  if (found === undefined)
    return Effect.fail(
      `${title} is off on ${computer.displayName ?? computer.name} now.`,
    );
  if (change._tag === 'TurnOff')
    return Effect.succeed({
      ...computer,
      plugins: computer.plugins.filter((plugin) => plugin !== found),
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
    plugins: computer.plugins.map((plugin) =>
      plugin === found ? { ...plugin, running, status, line: null } : plugin,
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
        return Effect.fail('Cloud no longer lists this Computer.');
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
          'Runs `npx @kestack/connect serve` on a machine called name, signed in as the account at email: its first Heartbeat lists it, online, running every Plugin enabled by default.',
      }),
      (machine, state) => reported(state, machine, true),
    ),
    StopComputer: Fake.control(
      ComputersFakeState,
      Machine.annotate({
        description:
          'Stops the CLI on a Computer already connected to the account at email: Cloud lists it offline, seen when it last reported.',
      }),
      (machine, state) => reported(state, machine, false),
    ),
    ReportStatus: Fake.control(
      ComputersFakeState,
      StatusReport.annotate({
        description:
          'The CLI on a Computer reports one Plugin’s Status in its next Heartbeat, with its line, or why it failed.',
      }),
      ({ email, computer, plugin, status, line }, state) =>
        onAccount(state, email, (listed) =>
          onComputer(listed, computer, (found) =>
            found.plugins.some((each) => each.plugin === plugin)
              ? Effect.succeed({
                  ...found,
                  plugins: found.plugins.map((each) =>
                    each.plugin === plugin ? { ...each, status, line } : each,
                  ),
                })
              : Effect.fail(`${found.name} runs no ${plugin}.`),
          ),
        ),
    ),
    SetPace: Fake.control(
      ComputersFakeState,
      Schema.Struct({ pace: Pace }).annotate({
        description:
          'How a Computer brings a Plugin up: quick, Ready at once, or held, Preparing until ReportStatus says otherwise.',
      }),
      ({ pace }, state) =>
        SubscriptionRef.update(state, (now) => ({ ...now, pace })),
    ),
    SetCloud: Fake.control(
      ComputersFakeState,
      Schema.Struct({ cloud: Cloud }).annotate({
        description:
          'Makes Cloud slow, so no list of Computers and no change comes back until it answers again, or unreachable, so every list and change fails until it answers.',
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
