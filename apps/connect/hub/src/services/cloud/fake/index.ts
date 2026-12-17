import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { fakeSignIn } from '@kestack/auth-toolkit/fake';
import { Fake } from '@kestack/kabuki/fake';
import {
  type Change,
  Cloud,
  type Listing,
  Refused,
} from '../contract/index.ts';

const FIRST_VERSION = '1.0.0';

const noComputer = new Refused({
  reason: 'In fake mode no Computer answers an app.',
});

const FakePermissions = Schema.Struct({
  keys: Schema.optionalKey(Schema.Array(Schema.String)),
  agents: Schema.optionalKey(Schema.Boolean),
  files: Schema.optionalKey(Schema.Boolean),
  network: Schema.optionalKey(Schema.Boolean),
});

const FakeRelease = Schema.Struct({
  name: Schema.String,
  title: Schema.String,
  about: Schema.String,
  version: Schema.String,
  permissions: FakePermissions,
});
type FakeRelease = typeof FakeRelease.Type;

const RELEASED: ReadonlyArray<FakeRelease> = [
  {
    name: 'todos',
    title: 'Todos',
    about: 'A short list of to-dos kept on each Computer.',
    version: FIRST_VERSION,
    permissions: {},
  },
  {
    name: 'notes',
    title: 'Notes',
    about: 'Notes you write, kept on your Computer.',
    version: FIRST_VERSION,
    permissions: { agents: true, keys: ['openrouter'] },
  },
  {
    name: 'library',
    title: 'Library',
    about: 'The videos and bookmarks you keep, saved on each Computer.',
    version: FIRST_VERSION,
    permissions: { files: true, network: true },
  },
];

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

const FakeBehind = Schema.Struct({
  cli: Schema.NullOr(Schema.String),
  plugins: Schema.Array(Schema.String),
  required: Schema.Boolean,
  requiredPlugins: Schema.Array(Schema.String),
});

const FakeComputer = Schema.Struct({
  behind: Schema.optionalKey(FakeBehind),
  id: Schema.String,
  name: Schema.String,
  displayName: Schema.NullOr(Schema.String),
  kind: Kind,
  online: Schema.Boolean,
  outdated: Schema.Boolean,
  lastSeen: Schema.Number,
  runs: Schema.Array(FakeRun),
});
type FakeComputer = typeof FakeComputer.Type;

const FakeAdded = Schema.Struct({
  name: Schema.String,
  source: Schema.String,
  kind: Schema.Literals(['official', 'local', 'other']),
});
type FakeAdded = typeof FakeAdded.Type;

const Answering = Schema.Literals(['answering', 'slow', 'unreachable']);

const Installing = Schema.Literals(['quick', 'held', 'refused']);

const Updating = Schema.Literals(['quick', 'held', 'failing']);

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
  releases: Schema.Array(FakeRelease),
  install: Installing,
  updating: Updating,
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

const versionOf = (now: CloudFakeState, plugin: string) =>
  now.releases.find(({ name }) => name === plugin)?.version ?? FIRST_VERSION;

const runOf = (
  plugin: string,
  now: CloudFakeState,
  online: boolean,
): FakeRun => ({
  plugin,
  on: true,
  runner: 'process',
  running: true,
  status: online ? startedAs(now.pace) : null,
  line: null,
  update: null,
  missing: null,
  version: versionOf(now, plugin),
});

const offOf = (plugin: string, now: CloudFakeState): FakeRun => ({
  ...runOf(plugin, now, false),
  on: false,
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
            outdated: false,
            lastSeen: Date.now(),
            runs: namesOf(now, account).map((plugin) =>
              runOf(plugin, now, true),
            ),
          },
        ]),
      );
    return onComputer(now, account, id, (computer) =>
      Effect.succeed({
        ...computer,
        online,
        outdated: online ? false : computer.outdated,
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

const titleOf = (now: CloudFakeState, plugin: string) =>
  [...now.releases, ...RELEASED].find(({ name }) => name === plugin)?.title ??
  null;

const TAKES_LINKS: ReadonlyArray<string> = ['notes', 'library'];

const listingOf = (now: CloudFakeState, account: string): Listing =>
  now.cloud === 'unreachable'
    ? { _tag: 'Unreachable', reason: UNREACHABLE }
    : {
        _tag: 'Listed',
        plugins: (now.added[account] ?? []).map(({ name, source, kind }) => ({
          name,
          source,
          kind,
        })),
        computers: (now.computers[account] ?? []).map((computer) => ({
          ...(computer.behind === undefined ? {} : { behind: computer.behind }),
          id: computer.id,
          name: computer.displayName ?? computer.name,
          reported: computer.name,
          kind: computer.kind,
          online: computer.online,
          lastSeen: computer.lastSeen,
          outdated: computer.outdated,
          plugins: computer.runs.map((run) => ({
            plugin: run.plugin,
            title: titleOf(now, run.plugin),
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
  change: Exclude<
    Change,
    {
      readonly _tag:
        | 'RemovePlugin'
        | 'RemoveComputer'
        | 'Install'
        | 'Reorder'
        | 'Update';
    }
  >,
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

const updatedOn = (now: CloudFakeState, account: string, computer: string) =>
  onComputer(now, account, computer, (found) => {
    if (!found.online) return Effect.fail(`${found.name} is offline.`);
    if (now.updating === 'failing')
      return Effect.fail(
        `${found.name} couldn’t switch its apps: notes is still saving.`,
      );
    const { behind: _behind, ...rest } = found;
    return Effect.succeed(rest);
  });

const doneUpdating = (state: Ref) =>
  Stream.runHead(
    Stream.filter(
      SubscriptionRef.changes(state),
      ({ updating }) => updating !== 'held',
    ),
  );

const taken = (state: Ref) =>
  Stream.runHead(
    Stream.filter(
      SubscriptionRef.changes(state),
      ({ install }) => install !== 'held',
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

const withoutApp = (
  now: CloudFakeState,
  account: string,
  plugin: string,
): CloudFakeState => ({
  ...withComputers(
    now,
    account,
    (now.computers[account] ?? []).map((computer) => ({
      ...computer,
      runs: computer.runs.filter((run) => run.plugin !== plugin),
    })),
  ),
  added: {
    ...now.added,
    [account]: (now.added[account] ?? []).filter(({ name }) => name !== plugin),
  },
});

const offEverywhere = (now: CloudFakeState, account: string, plugin: string) =>
  !(now.computers[account] ?? []).some(({ runs }) =>
    runs.some((run) => run.plugin === plugin && run.on),
  );

const NOT_OFFERED = 'Connect doesn’t offer this app any more.';

const installed = (
  now: CloudFakeState,
  account: string,
  { computer, plugin, runner }: Extract<Change, { readonly _tag: 'Install' }>,
) => {
  if (
    now.install === 'refused' ||
    !now.releases.some(({ name }) => name === plugin)
  )
    return Effect.fail(NOT_OFFERED);
  const added = now.added[account] ?? [];
  const entry: FakeAdded = {
    name: plugin,
    source: `the official ${plugin}`,
    kind: 'official',
  };
  return Effect.succeed({
    ...withComputers(
      now,
      account,
      (now.computers[account] ?? []).map((each) => {
        const others = each.runs.filter((run) => run.plugin !== plugin);
        const before = each.runs.find((run) => run.plugin === plugin);
        return {
          ...each,
          runs:
            each.id === computer
              ? [...others, { ...runOf(plugin, now, each.online), runner }]
              : [...others, before ?? offOf(plugin, now)],
        };
      }),
    ),
    added: {
      ...now.added,
      [account]: [...added.filter(({ name }) => name !== plugin), entry],
    },
  });
};

const reordered = (
  computers: ReadonlyArray<FakeComputer>,
  ids: ReadonlyArray<string>,
) => {
  const rank = (id: string) => {
    const at = ids.indexOf(id);
    return at === -1 ? ids.length : at;
  };
  return computers.toSorted((one, other) => rank(one.id) - rank(other.id));
};

const changed = (now: CloudFakeState, account: string, change: Change) => {
  if (change._tag === 'Reorder')
    return Effect.succeed(
      withComputers(
        now,
        account,
        reordered(now.computers[account] ?? [], change.computers),
      ),
    );
  if (change._tag === 'RemovePlugin')
    return (now.added[account] ?? []).some(({ name }) => name === change.plugin)
      ? Effect.succeed(withoutApp(now, account, change.plugin))
      : Effect.fail('This app isn’t on your list any more.');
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
  if (change._tag === 'Install') return installed(now, account, change);
  if (change._tag === 'Update') return updatedOn(now, account, change.computer);
  return onComputer(now, account, change.computer, (computer) =>
    changedOn(computer, change, now),
  ).pipe(
    Effect.map((next) =>
      change._tag === 'TurnOff' && offEverywhere(next, account, change.plugin)
        ? withoutApp(next, account, change.plugin)
        : next,
    ),
  );
};

const nameOfFolder = (folder: string) =>
  folder
    .split('/')
    .filter((part) => part !== '' && part !== '.')
    .at(-1) ?? '';

const entryOf = (app: string): FakeAdded =>
  app.includes('/')
    ? { name: nameOfFolder(app), source: app, kind: 'local' }
    : { name: app, source: `the official ${app}`, kind: 'official' };

const addedTo = (now: CloudFakeState, account: string, app: string) => {
  const entry = entryOf(app.trim());
  if (entry.kind === 'local' && !entry.name.startsWith('local-'))
    return Effect.fail(
      'The folder of an app of your own is named local-<name>.',
    );
  if (
    entry.kind === 'official' &&
    !now.releases.some(({ name }) => name === entry.name)
  )
    return Effect.fail(NOT_OFFERED);
  const added = now.added[account] ?? [];
  if (added.some(({ name }) => name === entry.name))
    return Effect.fail(`You already have an app named ${entry.name}.`);
  return Effect.succeed({
    ...withComputers(
      now,
      account,
      (now.computers[account] ?? []).map((computer) => ({
        ...computer,
        runs: [...computer.runs, runOf(entry.name, now, computer.online)],
      })),
    ),
    added: { ...now.added, [account]: [...added, entry] },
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
    releases: RELEASED,
    install: 'quick',
    updating: 'quick',
  },
  controls: {
    ConnectComputer: Fake.control(
      CloudFakeState,
      Machine.annotate({
        description:
          'Runs `npx @kestack/connect@latest` on a machine of this kind called name, signed in as the account at email: its first Heartbeat lists it, online and up to date, with every app on the list on.',
      }),
      (machine, state) => connected(state, machine, true),
    ),
    AddApp: Fake.control(
      CloudFakeState,
      Schema.Struct({ email: Schema.String, app: Schema.String }).annotate({
        description:
          'The account at email adds an app from a terminal on each of its Computers: an official app by its name, such as todos, or a folder of its own, such as ./local-diary, as `ke-connect add` does. Every Computer of it runs the app. A new account has no apps.',
      }),
      ({ email, app }, state) =>
        onAccount(state, email, (now, account) => addedTo(now, account, app)),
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
          'Another browser removes an app from one Computer of the account at email: it stays on the list while another Computer has it.',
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
    PublishRelease: Fake.control(
      CloudFakeState,
      Schema.Struct({
        name: Schema.String,
        version: Schema.String,
        permissions: Schema.optionalKey(FakePermissions),
      }).annotate({
        description:
          'A deploy of Cloud publishes a Version of an official app: a newer one of an app it offers, or the first of a new app, with what it asks to use when that changes. Each Computer takes it when TakeVersion says so.',
      }),
      ({ name, version, permissions }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          releases: now.releases.some((each) => each.name === name)
            ? now.releases.map((each) =>
                each.name === name
                  ? {
                      ...each,
                      version,
                      permissions: permissions ?? each.permissions,
                    }
                  : each,
              )
            : [
                ...now.releases,
                {
                  name,
                  title: name.charAt(0).toUpperCase() + name.slice(1),
                  about: 'An official app.',
                  version,
                  permissions: permissions ?? {},
                },
              ],
        })),
    ),
    RetireRelease: Fake.control(
      CloudFakeState,
      Schema.Struct({ name: Schema.String }).annotate({
        description:
          'A deploy of Cloud stops offering an official app: nobody can add it any more, and a Computer that has it keeps it.',
      }),
      ({ name }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          releases: now.releases.filter((each) => each.name !== name),
        })),
    ),
    SetInstall: Fake.control(
      CloudFakeState,
      Schema.Struct({ install: Installing }).annotate({
        description:
          'How Cloud takes an app added to a Computer from the Hub: quick, at once; held, nothing comes back until it is quick again; or refused, as when the app left the Release list a moment before.',
      }),
      ({ install }, state) =>
        SubscriptionRef.update(state, (now) => ({ ...now, install })),
    ),
    RefuseOldCli: Fake.control(
      CloudFakeState,
      Schema.Struct({ email: Schema.String, name: Schema.String }).annotate({
        description:
          'Cloud refuses the CLI a Computer of the account at email runs, because it sends no contract generations or speaks another Heartbeat: its Heartbeats are refused and it is listed outdated, until ConnectComputer runs the newest Connect on it.',
      }),
      ({ email, name }, state) =>
        onAccount(state, email, (now, account) =>
          onComputer(now, account, idOf(name), (found) =>
            Effect.succeed({ ...found, outdated: true }),
          ),
        ),
    ),
    FallBehind: Fake.control(
      CloudFakeState,
      Schema.Struct({
        email: Schema.String,
        name: Schema.String,
        required: Schema.Boolean,
      }).annotate({
        description:
          'Cloud publishes a newer Connect and a newer notes than the Computer called name of the account at email runs; required, when the new Cloud also changed a contract that Connect uses, so the Computer is refused until it updates.',
      }),
      ({ email, name, required }, state) =>
        onAccount(state, email, (now, account) =>
          onComputer(now, account, idOf(name), (found) =>
            Effect.succeed({
              ...found,
              behind: {
                cli: '0.9.0',
                plugins: required ? [] : ['notes'],
                required,
                requiredPlugins: [],
              },
            }),
          ),
        ),
    ),
    SetUpdating: Fake.control(
      CloudFakeState,
      Schema.Struct({ updating: Updating }).annotate({
        description:
          'How a Computer answers Update from the Hub: quick, at once; held, nothing comes back until it is quick again; or failing, as when an app cannot switch yet.',
      }),
      ({ updating }, state) =>
        SubscriptionRef.update(state, (now) => ({ ...now, updating })),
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
        refresh: () => reachable(state, () => Effect.void),
        awaitComputer: () => Effect.never,
        call: () => Effect.fail(noComputer),
        stream: () => Stream.fail(noComputer),
        readFile: () => Stream.fail(noComputer),
        fileLink: () => Effect.fail(noComputer),
        bundle: () => Effect.fail(noComputer),
        bundleFile: () => Effect.fail(noComputer),
        bundleSource: () => Effect.fail(noComputer),
        change: (account, change) =>
          Effect.andThen(
            change._tag === 'Install'
              ? taken(state)
              : change._tag === 'Update'
                ? doneUpdating(state)
                : Effect.void,
            updated(state, (now) => changed(now, account, change)),
          ),
        releases: () =>
          SubscriptionRef.changes(state).pipe(
            Stream.filter(({ cloud: answering }) => answering === 'answering'),
            Stream.map(({ releases }) =>
              releases.map(({ name, title, about, version, permissions }) => ({
                name,
                title,
                about,
                version,
                permissions,
              })),
            ),
            Stream.changesWith(
              (one, other) => JSON.stringify(one) === JSON.stringify(other),
            ),
          ),
      }),
    ),
});
