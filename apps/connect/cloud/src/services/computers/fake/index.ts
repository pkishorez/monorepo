import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { fakeSignIn } from '@kestack/auth-toolkit/fake';
import { Fake } from '@kestack/kabuki/fake';
import {
  type Change,
  ChangeRefused,
  Computers,
  type Listing,
} from '../contract/index.ts';
import { OFFICIAL } from './official.ts';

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

const FakeOwn = Schema.Struct({
  name: Schema.String,
  title: Schema.String,
  about: Schema.String,
  hash: Schema.String,
});
type FakeOwn = typeof FakeOwn.Type;

const Cloud = Schema.Literals(['answering', 'slow', 'unreachable']);

const Pace = Schema.Literals(['quick', 'held']);
type Pace = typeof Pace.Type;

const ComputersFakeState = Schema.Struct({
  accounts: Schema.Record(Schema.String, Schema.Array(FakeComputer)),
  yours: Schema.Record(Schema.String, Schema.Array(FakeOwn)),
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

const OWNER_TAG = '0a1b2c3d4e';

const titleOf = (plugin: string, yours: ReadonlyArray<FakeOwn>) =>
  [...OFFICIAL, ...yours].find((entry) => entry.name === plugin)?.title ??
  plugin;

const yoursOf = (now: ComputersFakeState, account: string) =>
  now.yours[account] ?? [];

const startedAs = (pace: Pace): Status =>
  pace === 'quick' ? 'Ready' : 'Preparing';

const turnedOnAs = (plugin: string, pace: Pace): FakePlugin => ({
  plugin,
  runner: 'process',
  running: true,
  status: startedAs(pace),
  line: null,
});

const defaultsOn = (
  pace: Pace,
  yours: ReadonlyArray<FakeOwn>,
): ReadonlyArray<FakePlugin> => [
  ...OFFICIAL.filter((entry) => entry.enabledByDefault).map((entry) =>
    turnedOnAs(entry.name, pace),
  ),
  ...yours.map((own) => turnedOnAs(own.name, pace)),
];

const onAccount = (
  state: Ref,
  email: string,
  change: (
    listed: ReadonlyArray<FakeComputer>,
    now: ComputersFakeState,
    account: string,
  ) => Effect.Effect<ReadonlyArray<FakeComputer>, string>,
) =>
  SubscriptionRef.updateEffect(state, (now) => {
    const account = accountOf(email);
    if (account === null)
      return Effect.fail(
        `Only an email at kestack.test signs in here, not ${email.trim()}.`,
      );
    return Effect.map(
      change(now.accounts[account] ?? [], now, account),
      (listed) => ({
        ...now,
        accounts: { ...now.accounts, [account]: listed },
      }),
    );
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
  onAccount(state, email, (listed, now, account) => {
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
          plugins: defaultsOn(now.pace, yoursOf(now, account)),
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

const listingOf = (now: ComputersFakeState, account: string): Listing =>
  now.cloud === 'unreachable'
    ? { _tag: 'Unreachable', reason: UNREACHABLE }
    : {
        _tag: 'Listed',
        collection: [
          ...OFFICIAL.map(({ name, title, about, hash, line, minCli }) => ({
            name,
            title,
            about,
            hash,
            line,
            minCli,
            owner: null,
          })),
          ...yoursOf(now, account).map(({ name, title, about, hash }) => ({
            name,
            title,
            about,
            hash,
            line: '',
            minCli: '',
            owner: OWNER_TAG,
          })),
        ],
        computers: (now.accounts[account] ?? []).map((computer) => ({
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

const knows = (plugin: string, yours: ReadonlyArray<FakeOwn>) =>
  [...OFFICIAL, ...yours].some((entry) => entry.name === plugin);

type ComputerChange = Exclude<Change, { readonly _tag: 'Delete' }>;

const changedOn = (
  computer: FakeComputer,
  change: ComputerChange,
  pace: Pace,
  yours: ReadonlyArray<FakeOwn>,
): Effect.Effect<FakeComputer | null, string> => {
  if (change._tag === 'Rename')
    return Effect.succeed({ ...computer, displayName: change.displayName });
  if (change._tag === 'Remove') return Effect.succeed(null);
  if (!knows(change.plugin, yours))
    return Effect.fail(`Cloud doesn't offer ${change.plugin}.`);
  const found = computer.plugins.find(
    (plugin) => plugin.plugin === change.plugin,
  );
  const title = titleOf(change.plugin, yours);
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

const deleted = (
  now: ComputersFakeState,
  account: string,
  plugin: string,
): Effect.Effect<ComputersFakeState, string> => {
  const yours = yoursOf(now, account);
  if (!yours.some((own) => own.name === plugin))
    return Effect.fail('Cloud doesn’t offer this Plugin.');
  return Effect.succeed({
    ...now,
    yours: {
      ...now.yours,
      [account]: yours.filter((own) => own.name !== plugin),
    },
    accounts: {
      ...now.accounts,
      [account]: (now.accounts[account] ?? []).map((computer) => ({
        ...computer,
        plugins: computer.plugins.filter((each) => each.plugin !== plugin),
      })),
    },
  });
};

const GivenOwn = Schema.Struct({
  email: Schema.String,
  name: Schema.String,
  title: Schema.String,
  about: Schema.String,
});

const ownOf = ({ name, title, about }: typeof GivenOwn.Type): FakeOwn => ({
  name: name.trim(),
  title: title.trim() === '' ? name.trim() : title.trim(),
  about: about.trim(),
  hash: `${name.trim()}${'0'.repeat(64)}`.slice(0, 64),
});

const refusedName = (plugin: string) =>
  !/^[a-z][a-z0-9]*$/.test(plugin)
    ? `${plugin} is not a Plugin name: lowercase letters and digits, starting with a letter.`
    : OFFICIAL.some((entry) => entry.name === plugin)
      ? `${plugin} is an Official Plugin’s name.`
      : null;

const given = (state: Ref, chosen: typeof GivenOwn.Type) =>
  SubscriptionRef.updateEffect(state, (now) => {
    const account = accountOf(chosen.email);
    if (account === null)
      return Effect.fail(
        `Only an email at kestack.test signs in here, not ${chosen.email.trim()}.`,
      );
    const own = ownOf(chosen);
    const refused = refusedName(own.name);
    if (refused !== null) return Effect.fail(refused);
    const yours = yoursOf(now, account);
    const known = yours.some((each) => each.name === own.name);
    const onEach = (computer: FakeComputer): FakeComputer =>
      known
        ? computer
        : {
            ...computer,
            plugins: [
              ...computer.plugins,
              {
                ...turnedOnAs(own.name, now.pace),
                status: computer.online ? startedAs(now.pace) : null,
              },
            ],
          };
    return Effect.succeed({
      ...now,
      yours: {
        ...now.yours,
        [account]: known
          ? yours.map((each) => (each.name === own.name ? own : each))
          : [...yours, own],
      },
      accounts: {
        ...now.accounts,
        [account]: (now.accounts[account] ?? []).map(onEach),
      },
    });
  });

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
      if (change._tag === 'Delete') return deleted(now, account, change.plugin);
      const listed = now.accounts[account] ?? [];
      const found = listed.find((computer) => computer.id === change.computer);
      if (found === undefined)
        return Effect.fail('Cloud no longer lists this Computer.');
      const yours = yoursOf(now, account);
      return Effect.map(changedOn(found, change, now.pace, yours), (next) => ({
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
  initial: { accounts: {}, yours: {}, cloud: 'answering', pace: 'quick' },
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
    GiveYours: Fake.control(
      ComputersFakeState,
      GivenOwn.annotate({
        description:
          'Uploads a Plugin of the account at email’s own, by name, as `ke-connect upload` would: it joins Yours in the Collection and turns on on every Computer of that account. Again with the same name, a new Version of it.',
      }),
      (own, state) => given(state, own),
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
