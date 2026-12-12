import { Effect, Layer, Result, Schema, Stream, SubscriptionRef } from 'effect';
import { fakeSignIn } from '@kestack/auth-toolkit/fake';
import { Fake } from '@kestack/kabuki/fake';
import {
  nameOfSource,
  parseSource,
  sourceText,
} from '@kestack/connect-protocol/package';
import {
  type Change,
  Cloud,
  type Listing,
  Refused,
} from '../contract/index.ts';

const TITLES: Readonly<Record<string, string>> = {
  todos: 'Todos',
  notes: 'Notes',
  library: 'Library',
};

const Status = Schema.Literals([
  'Preparing',
  'Starting',
  'Ready',
  'Failed',
  'Stopped',
]);
type Status = typeof Status.Type;

const Kind = Schema.Literals(['mac', 'linux', 'windows']);

const FakeRun = Schema.Struct({
  plugin: Schema.String,
  on: Schema.Boolean,
  runner: Schema.Literals(['process', 'docker']),
  running: Schema.Boolean,
  status: Schema.NullOr(Status),
  line: Schema.NullOr(Schema.String),
  update: Schema.NullOr(Schema.String),
  missing: Schema.NullOr(Schema.String),
  version: Schema.String,
});
type FakeRun = typeof FakeRun.Type;

const FakeComputer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  displayName: Schema.NullOr(Schema.String),
  kind: Kind,
  online: Schema.Boolean,
  lastSeen: Schema.Number,
  runs: Schema.Array(FakeRun),
});
type FakeComputer = typeof FakeComputer.Type;

const FakeAdded = Schema.Struct({ name: Schema.String, source: Schema.String });

const Answering = Schema.Literals(['answering', 'slow', 'unreachable']);

const FIRST_VERSION = '1.0.0';

const Pace = Schema.Literals(['quick', 'held']);
type Pace = typeof Pace.Type;

const ConnectIs = Schema.Literals(['current', 'old']);

const CloudFakeState = Schema.Struct({
  computers: Schema.Record(Schema.String, Schema.Array(FakeComputer)),
  added: Schema.Record(Schema.String, Schema.Array(FakeAdded)),
  made: Schema.Number,
  cloud: Answering,
  pace: Pace,
  connect: ConnectIs,
});
type CloudFakeState = typeof CloudFakeState.Type;

type Ref = SubscriptionRef.SubscriptionRef<CloudFakeState>;

const UNREACHABLE =
  'Could not reach Cloud at https://connect.fake. Check your connection.';

const NOT_HERE = (email: string) =>
  `Only an email at kestack.test signs in here, not ${email.trim()}.`;

const accountOf = (email: string) =>
  fakeSignIn(email.trim(), '')?.user.id ?? null;

const idOf = (name: string) => name.trim().toLowerCase().replace(/\s+/g, '-');

const namesOf = (now: CloudFakeState, account: string) =>
  (now.added[account] ?? []).map(({ name }) => name);

const startedAs = (pace: Pace): Status =>
  pace === 'quick' ? 'Ready' : 'Preparing';

const runOf = (plugin: string, pace: Pace, online: boolean): FakeRun => ({
  plugin,
  on: true,
  runner: 'process',
  running: true,
  status: online ? startedAs(pace) : null,
  line: null,
  update: null,
  missing: null,
  version: FIRST_VERSION,
});

const onAccount = (
  state: Ref,
  email: string,
  change: (
    now: CloudFakeState,
    account: string,
  ) => Effect.Effect<CloudFakeState, string>,
) =>
  SubscriptionRef.updateEffect(state, (now) => {
    const account = accountOf(email);
    return account === null
      ? Effect.fail(NOT_HERE(email))
      : change(now, account);
  });

const withComputers = (
  now: CloudFakeState,
  account: string,
  computers: ReadonlyArray<FakeComputer>,
): CloudFakeState => ({
  ...now,
  computers: { ...now.computers, [account]: computers },
});

const onComputer = (
  now: CloudFakeState,
  account: string,
  id: string,
  change: (computer: FakeComputer) => Effect.Effect<FakeComputer, string>,
) => {
  const listed = now.computers[account] ?? [];
  const found = listed.find((computer) => computer.id === id);
  return found === undefined
    ? Effect.fail(`${id} is not connected.`)
    : Effect.map(change(found), (changed) =>
        withComputers(
          now,
          account,
          listed.map((computer) => (computer === found ? changed : computer)),
        ),
      );
};

const onRun = (
  computer: FakeComputer,
  plugin: string,
  change: (run: FakeRun) => FakeRun,
): Effect.Effect<FakeComputer, string> =>
  computer.runs.some((run) => run.plugin === plugin)
    ? Effect.succeed({
        ...computer,
        runs: computer.runs.map((run) =>
          run.plugin === plugin ? change(run) : run,
        ),
      })
    : Effect.fail(`${computer.name} runs no ${plugin}.`);

const Machine = Schema.Struct({
  email: Schema.String,
  name: Schema.String,
  kind: Kind,
});

const connected = (
  state: Ref,
  { email, name, kind }: typeof Machine.Type,
  online: boolean,
) =>
  onAccount(state, email, (now, account) => {
    const id = idOf(name);
    if (id === '') return Effect.fail('A Computer needs a name.');
    const listed = now.computers[account] ?? [];
    const found = listed.find((computer) => computer.id === id);
    if (found === undefined && !online)
      return Effect.fail(`${name.trim()} is not connected to ${email.trim()}.`);
    if (found === undefined)
      return Effect.succeed(
        withComputers(now, account, [
          ...listed,
          {
            id,
            name: name.trim(),
            displayName: null,
            kind,
            online: true,
            lastSeen: Date.now(),
            runs: namesOf(now, account).map((plugin) =>
              runOf(plugin, now.pace, true),
            ),
          },
        ]),
      );
    return onComputer(now, account, id, (computer) =>
      Effect.succeed({
        ...computer,
        online,
        lastSeen: online ? Date.now() : computer.lastSeen,
      }),
    );
  });

const listedStatus = ({ status, line }: FakeRun) => {
  switch (status) {
    case null:
      return null;
    case 'Preparing':
    case 'Stopped':
      return { _tag: status };
    case 'Starting':
      return { _tag: 'Starting' as const, line };
    case 'Ready':
      return line === null
        ? { _tag: 'Ready' as const }
        : { _tag: 'Ready' as const, line };
    case 'Failed':
      return { _tag: 'Failed' as const, why: line ?? 'It stopped on its own.' };
  }
};

const titleOf = (plugin: string) => TITLES[plugin] ?? null;

const TAKES_LINKS: ReadonlyArray<string> = ['notes', 'library'];

const listingOf = (now: CloudFakeState, account: string): Listing =>
  now.cloud === 'unreachable'
    ? { _tag: 'Unreachable', reason: UNREACHABLE }
    : {
        _tag: 'Listed',
        plugins: (now.added[account] ?? []).map(({ name, source }) => ({
          name,
          source,
        })),
        computers: (now.computers[account] ?? []).map((computer) => ({
          id: computer.id,
          name: computer.displayName ?? computer.name,
          reported: computer.name,
          kind: computer.kind,
          online: computer.online,
          lastSeen: computer.lastSeen,
          outdated: false,
          plugins: computer.runs.map((run) => ({
            plugin: run.plugin,
            title: titleOf(run.plugin),
            on: run.on,
            runner: run.runner,
            running: run.running,
            status: run.on ? listedStatus(run) : null,
            update: run.update,
            takesLinks: TAKES_LINKS.includes(run.plugin),
            version: run.version,
          })),
        })),
      };

const sameListing = (one: Listing, other: Listing) =>
  JSON.stringify(one) === JSON.stringify(other);

const changedOn = (
  computer: FakeComputer,
  change: Exclude<Change, { readonly _tag: 'RemovePlugin' | 'RemoveComputer' }>,
  { pace, connect }: Pick<CloudFakeState, 'pace' | 'connect'>,
): Effect.Effect<FakeComputer, string> => {
  if (change._tag === 'Rename')
    return Effect.succeed({ ...computer, displayName: change.displayName });
  const status = (running: boolean): Status | null =>
    !computer.online ? null : running ? startedAs(pace) : 'Stopped';
  switch (change._tag) {
    case 'TurnOn':
      return onRun(computer, change.plugin, (run) => ({
        ...run,
        on: true,
        runner: change.runner,
        status: status(run.running),
        line: null,
      }));
    case 'TurnOff':
      return onRun(computer, change.plugin, (run) => ({
        ...run,
        on: false,
        status: null,
        line: null,
      }));
    case 'Reload':
      if (connect === 'old')
        return Effect.fail(
          `Update Connect on ${computer.name} to reload from here.`,
        );
      return computer.online
        ? onRun(computer, change.plugin, (run) => ({
            ...run,
            status: run.missing === null ? startedAs(pace) : 'Failed',
            line: run.missing,
          }))
        : Effect.fail(`${computer.name} is offline.`);
    case 'Stop':
    case 'Start':
      return computer.runs.some(
        (run) => run.plugin === change.plugin && !run.on,
      )
        ? Effect.fail(`This app is off on ${computer.name} now.`)
        : onRun(computer, change.plugin, (run) => ({
            ...run,
            running: change._tag === 'Start',
            status: status(change._tag === 'Start'),
            line: null,
          }));
  }
};

const answered = (state: Ref) =>
  Stream.runHead(
    Stream.filter(
      SubscriptionRef.changes(state),
      ({ cloud }) => cloud !== 'slow',
    ),
  );

const reachable = <A>(
  state: Ref,
  then: (now: CloudFakeState) => Effect.Effect<A, string>,
) =>
  Effect.gen(function* () {
    yield* answered(state);
    const now = yield* SubscriptionRef.get(state);
    if (now.cloud === 'unreachable') return yield* Effect.fail(UNREACHABLE);
    return yield* then(now);
  }).pipe(Effect.mapError((reason) => new Refused({ reason })));

const updated = (
  state: Ref,
  change: (now: CloudFakeState) => Effect.Effect<CloudFakeState, string>,
) =>
  reachable(state, () =>
    SubscriptionRef.updateEffect(state, (now) =>
      now.cloud === 'unreachable' ? Effect.fail(UNREACHABLE) : change(now),
    ),
  );

const changed = (now: CloudFakeState, account: string, change: Change) => {
  if (change._tag === 'RemovePlugin') {
    const added = now.added[account] ?? [];
    if (!added.some(({ name }) => name === change.plugin))
      return Effect.fail('This app isn’t on your list any more.');
    return Effect.succeed({
      ...withComputers(
        now,
        account,
        (now.computers[account] ?? []).map((computer) => ({
          ...computer,
          runs: computer.runs.filter((run) => run.plugin !== change.plugin),
        })),
      ),
      added: {
        ...now.added,
        [account]: added.filter(({ name }) => name !== change.plugin),
      },
    });
  }
  const listed = now.computers[account] ?? [];
  if (!listed.some(({ id }) => id === change.computer))
    return Effect.fail('Cloud no longer lists this Computer.');
  if (change._tag === 'RemoveComputer')
    return Effect.succeed(
      withComputers(
        now,
        account,
        listed.filter(({ id }) => id !== change.computer),
      ),
    );
  return onComputer(now, account, change.computer, (computer) =>
    changedOn(computer, change, now),
  );
};

const addedTo = (now: CloudFakeState, account: string, given: string) => {
  const parsed = Effect.runSync(Effect.result(parseSource(given)));
  const source = Result.isSuccess(parsed) ? parsed.success : null;
  const name = source === null ? null : nameOfSource(source);
  if (source === null || name === null || source._tag !== 'GitHub')
    return Effect.fail(
      'That isn’t a GitHub address such as github.com/<owner>/<repo>#<app>.',
    );
  const added = now.added[account] ?? [];
  if (added.some((entry) => entry.name === name))
    return Effect.fail(`You already have an app named ${name}.`);
  return Effect.succeed({
    ...withComputers(
      now,
      account,
      (now.computers[account] ?? []).map((computer) => ({
        ...computer,
        runs: [...computer.runs, runOf(name, now.pace, computer.online)],
      })),
    ),
    added: {
      ...now.added,
      [account]: [...added, { name, source: sourceText(source) }],
    },
  });
};

const StatusReport = Schema.Struct({
  email: Schema.String,
  computer: Schema.String,
  plugin: Schema.String,
  status: Status,
  line: Schema.NullOr(Schema.String),
});

const MissingTool = Schema.Struct({
  email: Schema.String,
  computer: Schema.String,
  plugin: Schema.String,
  missing: Schema.NullOr(Schema.String),
});

const HeldUpdate = Schema.Struct({
  email: Schema.String,
  computer: Schema.String,
  plugin: Schema.String,
  update: Schema.NullOr(Schema.String),
});

export const cloud = Fake.make({
  name: 'cloud',
  state: CloudFakeState,
  initial: {
    computers: {},
    added: {},
    made: 0,
    cloud: 'answering',
    pace: 'quick',
    connect: 'current',
  },
  controls: {
    ConnectComputer: Fake.control(
      CloudFakeState,
      Machine.annotate({
        description:
          'Runs `npx @kestack/connect` on a machine of this kind called name, signed in as the account at email: its first Heartbeat lists it, online, with every app on the list on.',
      }),
      (machine, state) => connected(state, machine, true),
    ),
    AddApp: Fake.control(
      CloudFakeState,
      Schema.Struct({ email: Schema.String, source: Schema.String }).annotate({
        description:
          'The account at email adds the app at a GitHub address, as `ke-connect add <source>` does: every Computer of it runs the app. A new account has no apps.',
      }),
      ({ email, source }, state) =>
        onAccount(state, email, (now, account) =>
          addedTo(now, account, source),
        ),
    ),
    StopComputer: Fake.control(
      CloudFakeState,
      Schema.Struct({ email: Schema.String, name: Schema.String }).annotate({
        description:
          'Stops the CLI on a Computer of the account at email: Cloud lists it offline, seen when it last reported.',
      }),
      ({ email, name }, state) =>
        connected(state, { email, name, kind: 'mac' }, false),
    ),
    RemoveComputer: Fake.control(
      CloudFakeState,
      Schema.Struct({ email: Schema.String, name: Schema.String }).annotate({
        description:
          'Another browser removes a Computer of the account at email from Connect: Cloud stops listing it.',
      }),
      ({ email, name }, state) =>
        onAccount(state, email, (now, account) =>
          changed(now, account, {
            _tag: 'RemoveComputer',
            computer: idOf(name),
          }),
        ),
    ),
    RemoveApp: Fake.control(
      CloudFakeState,
      Schema.Struct({ email: Schema.String, app: Schema.String }).annotate({
        description:
          'The account at email removes an app from its list elsewhere, as `ke-connect remove <app>` does: no Computer runs it any more.',
      }),
      ({ email, app }, state) =>
        onAccount(state, email, (now, account) =>
          changed(now, account, { _tag: 'RemovePlugin', plugin: app }),
        ),
    ),
    TurnAppOff: Fake.control(
      CloudFakeState,
      Schema.Struct({
        email: Schema.String,
        computer: Schema.String,
        app: Schema.String,
      }).annotate({
        description:
          'Another browser turns an app off on one Computer of the account at email: it stays on the list.',
      }),
      ({ email, computer, app }, state) =>
        onAccount(state, email, (now, account) =>
          changed(now, account, {
            _tag: 'TurnOff',
            computer: idOf(computer),
            plugin: app,
          }),
        ),
    ),
    ReportStatus: Fake.control(
      CloudFakeState,
      StatusReport.annotate({
        description:
          'The CLI on a Computer reports one app’s Status in its next Heartbeat, with its line, or why it failed.',
      }),
      ({ email, computer, plugin, status, line }, state) =>
        onAccount(state, email, (now, account) =>
          onComputer(now, account, idOf(computer), (found) =>
            onRun(found, plugin, (run) => ({ ...run, status, line })),
          ),
        ),
    ),
    SetMissing: Fake.control(
      CloudFakeState,
      MissingTool.annotate({
        description:
          'An app’s setup checks find something missing on a Computer, so it is Failed there with what to do. Null is the User installing it: the app stays Failed until it is reloaded.',
      }),
      ({ email, computer, plugin, missing }, state) =>
        onAccount(state, email, (now, account) =>
          onComputer(now, account, idOf(computer), (found) =>
            onRun(found, plugin, (run) =>
              missing === null
                ? { ...run, missing }
                : { ...run, missing, status: 'Failed', line: missing },
            ),
          ),
        ),
    ),
    HoldUpdate: Fake.control(
      CloudFakeState,
      HeldUpdate.annotate({
        description:
          'The CLI on a Computer finds a newer Version of an app it does not take, and reports why; null when it takes it after all.',
      }),
      ({ email, computer, plugin, update }, state) =>
        onAccount(state, email, (now, account) =>
          onComputer(now, account, idOf(computer), (found) =>
            onRun(found, plugin, (run) => ({ ...run, update })),
          ),
        ),
    ),
    TakeVersion: Fake.control(
      CloudFakeState,
      Schema.Struct({
        email: Schema.String,
        computer: Schema.String,
        plugin: Schema.String,
        version: Schema.String,
      }).annotate({
        description:
          'The CLI on a Computer takes a new Version of an app and reports it on its live line, so its door serves that Version’s page.',
      }),
      ({ email, computer, plugin, version }, state) =>
        onAccount(state, email, (now, account) =>
          onComputer(now, account, idOf(computer), (found) =>
            onRun(found, plugin, (run) => ({ ...run, version })),
          ),
        ),
    ),
    SetPace: Fake.control(
      CloudFakeState,
      Schema.Struct({ pace: Pace }).annotate({
        description:
          'How a Computer brings an app up: quick, Ready at once, or held, Preparing until ReportStatus says otherwise.',
      }),
      ({ pace }, state) =>
        SubscriptionRef.update(state, (now) => ({ ...now, pace })),
    ),
    SetConnect: Fake.control(
      CloudFakeState,
      Schema.Struct({ connect: ConnectIs }).annotate({
        description:
          'Which Connect every Computer runs: current, or old, from before an app could be reloaded from the Hub.',
      }),
      ({ connect }, state) =>
        SubscriptionRef.update(state, (now) => ({ ...now, connect })),
    ),
    SetCloud: Fake.control(
      CloudFakeState,
      Schema.Struct({ cloud: Answering }).annotate({
        description:
          'Makes Cloud slow, so nothing comes back until it answers again, or unreachable, so every call fails until it answers.',
      }),
      ({ cloud: answering }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          cloud: answering,
        })),
    ),
  },
  layer: (state) =>
    Layer.succeed(
      Cloud,
      Cloud.of({
        listing: (account) =>
          SubscriptionRef.changes(state).pipe(
            Stream.filter(({ cloud: answering }) => answering !== 'slow'),
            Stream.map((now) => listingOf(now, account)),
            Stream.changesWith(sameListing),
          ),
        awaitComputer: () => Effect.never,
        change: (account, change) =>
          updated(state, (now) => changed(now, account, change)),
        add: (account, source) =>
          updated(state, (now) => addedTo(now, account, source)),
      }),
    ),
});
