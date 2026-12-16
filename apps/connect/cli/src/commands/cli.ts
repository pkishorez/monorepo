import { Config, Effect } from 'effect';
import { Argument, Command, Flag } from 'effect/cli';
import { NodeRuntime, NodeServices } from '@effect/platform-node';
import { build } from './develop/build.js';
import { check } from './develop/check.js';
import { release } from './develop/release.js';
import { releases } from './develop/releases.js';
import { add } from './plugins/add.js';
import { plugins } from './plugins/plugins.js';
import { remove } from './plugins/remove.js';
import { update } from './plugins/update.js';
import { forget } from './run/forget.js';
import { list } from './run/list.js';
import { serve } from './run/serve.js';
import { stop } from './run/stop.js';
import { HEARTBEAT_EVERY } from '@kestack/connect-cloud-contract/heartbeat';
import type { Defaults, Wiring } from './shared.js';

const DEFAULT_HEARTBEAT = HEARTBEAT_EVERY / 1000;

const nameOr = (fallback: string) =>
  Flag.String('name').pipe(
    Flag.withAlias('n'),
    Flag.withDescription(
      `The Computer's name on this machine; KE_CONNECT_NAME, else ${fallback}`,
    ),
    Flag.withFallbackConfig(Config.String('KE_CONNECT_NAME')),
    Flag.withDefault(fallback),
  );

const port = Flag.Int('port').pipe(
  Flag.withAlias('p'),
  Flag.withDescription(
    'The local port the tunnel points at; any free port unless given',
  ),
  Flag.withDefault(0),
);

const cloudOr = (fallback: string) =>
  Flag.String('cloud').pipe(
    Flag.withDescription(`Cloud; KE_CONNECT_CLOUD, else ${fallback}`),
    Flag.withFallbackConfig(Config.String('KE_CONNECT_CLOUD')),
    Flag.withDefault(fallback),
  );

const heartbeat = Flag.Int('heartbeat').pipe(
  Flag.withDescription(
    `Seconds between Heartbeats when nothing changes; ${DEFAULT_HEARTBEAT} unless given`,
  ),
  Flag.withDefault(DEFAULT_HEARTBEAT),
);

const devtools = Flag.String('devtools').pipe(
  Flag.withDescription(
    'A DevTools Server to show this Computer in, such as http://127.0.0.1:14400; KE_DEVTOOLS, else none',
  ),
  Flag.withFallbackConfig(Config.String('KE_DEVTOOLS')),
  Flag.optional,
);

const yes = Flag.Boolean('yes').pipe(
  Flag.withAlias('y'),
  Flag.withDescription('Go ahead without asking first'),
  Flag.withDefault(false),
);

const deleteData = Flag.Boolean('delete-data').pipe(
  Flag.withDescription(
    "Also delete this Computer's data of the Plugin, after asking; kept unless given",
  ),
  Flag.withDefault(false),
);

const force = Flag.Boolean('force').pipe(
  Flag.withDescription(
    'Take the newest Release even though its tables cannot read the data kept here, setting that data aside',
  ),
  Flag.withDefault(false),
);

const tgz = Flag.Boolean('tgz').pipe(
  Flag.withDescription(
    "Also pack the Package into dist/<plugin>-<version>.tgz, the asset of its Release, versioned by the folder's package.json",
  ),
  Flag.withDefault(false),
);

const message = Flag.String('message').pipe(
  Flag.withAlias('m'),
  Flag.withDescription(
    'What changed since the last release, in a line; needed unless nothing changed',
  ),
  Flag.optional,
);

const checkOnly = Flag.Boolean('check').pipe(
  Flag.withDescription(
    'Only say whether the Plugin as it builds now is its newest release; writes nothing',
  ),
  Flag.withDefault(false),
);

const out = Flag.String('out').pipe(
  Flag.withDescription(
    'The folder the assets and releases.json are written to',
  ),
);

const baseUrl = Flag.String('base-url').pipe(
  Flag.withDescription(
    'Where the assets will be served from, such as /releases or https://example.com/releases',
  ),
  Flag.optional,
);

const github = Flag.String('github').pipe(
  Flag.withDescription(
    'The <owner>/<repo> whose GitHub releases will hold the assets, each tagged <plugin>@<version>',
  ),
  Flag.optional,
);

const cliFolder = Flag.String('cli').pipe(
  Flag.withDescription(
    "ke-connect's own folder: build its Runtime too, and write its asset and cli.json beside the list",
  ),
  Flag.optional,
);

const requireLogged = Flag.Boolean('require-logged').pipe(
  Flag.withDescription(
    'Fail, writing nothing, when a Plugin builds to something its releases.json does not end at',
  ),
  Flag.withDefault(false),
);

const pluginsFolder = Argument.String('plugins-folder').pipe(
  Argument.withDescription(
    'A folder of Plugins: each sub-folder with a package.json is built',
  ),
);

const plugin = Argument.String('plugin').pipe(
  Argument.withDescription('The Plugin, by its name, such as todos'),
);

const folder = Argument.String('folder').pipe(
  Argument.withDescription("The Plugin's folder; this one unless given"),
  Argument.withDefault('.'),
);

const reasonOf = (error: unknown): string => {
  if (!(error instanceof Error)) return String(error);
  const cause = error.cause === undefined ? '' : reasonOf(error.cause);
  return [error.message, cause].filter((part) => part !== '').join(': ');
};

const exitCodeOf = (error: unknown): number => {
  const code = (error as { readonly exitCode?: unknown } | null)?.exitCode;
  return typeof code === 'number' ? code : 1;
};

const exitWith = (error: unknown) =>
  Effect.sync(() => {
    process.stderr.write(`${reasonOf(error)}\n`);
    process.exitCode = exitCodeOf(error);
  });

const oneShot =
  (wiring: Wiring) =>
  <A, E, R>(command: Effect.Effect<A, E, R>) =>
    Effect.andThen(wiring.ready, command).pipe(Effect.catch(exitWith));

const placeOf = ({ name, cloud }: Defaults) => ({
  name: nameOr(name),
  cloud: cloudOr(cloud),
});

type Place = ReturnType<typeof placeOf>;

const runCommands = (wiring: Wiring, { name }: Place) => [
  Command.make('stop', { name }, (flags) =>
    stop(flags.name).pipe(oneShot(wiring)),
  ).pipe(Command.withDescription('Stop a running Computer')),
  Command.make('list', {}, () => list().pipe(oneShot(wiring))).pipe(
    Command.withDescription(
      'Every Computer on this machine: whether it runs, its address and its last start',
    ),
  ),
  Command.make('forget', { name }, (flags) =>
    forget(wiring)(flags.name).pipe(oneShot(wiring)),
  ).pipe(
    Command.withDescription(
      "Stop a Computer, remove it from Cloud, sign it out and delete its files; its Plugins' data is kept",
    ),
  ),
];

const pluginCommands = (wiring: Wiring, { name, cloud }: Place) => [
  Command.make(
    'add',
    {
      source: Argument.String('source').pipe(
        Argument.withDescription(
          'github.com/<owner>/<repo>#<plugin>, or the folder of an app of your own, named local-<name>',
        ),
      ),
      name,
      cloud,
    },
    ({ source, ...flags }) => add(wiring)(source, flags).pipe(oneShot(wiring)),
  ).pipe(
    Command.withDescription(
      'Add a Plugin to your list: from GitHub, every Computer of yours runs it; from a folder named local-<name>, only this one',
    ),
  ),
  Command.make(
    'remove',
    { plugin, deleteData, yes, name, cloud },
    ({ plugin: removed, ...flags }) =>
      remove(wiring)(removed, flags).pipe(oneShot(wiring)),
  ).pipe(
    Command.withDescription(
      'Remove a Plugin from your list: every Computer stops it and keeps its data, unless --delete-data',
    ),
  ),
  Command.make('plugins', { name, cloud }, (flags) =>
    plugins(wiring)(flags).pipe(oneShot(wiring)),
  ).pipe(
    Command.withDescription(
      'Your Plugin list, and how each one runs on this Computer',
    ),
  ),
  Command.make(
    'update',
    { plugin, force, yes, name },
    ({ plugin: updated, ...flags }) =>
      update(wiring)(updated, flags).pipe(oneShot(wiring)),
  ).pipe(
    Command.withDescription(
      "With --force, take a Plugin's newest Release even though it cannot read the data kept here, setting that data aside",
    ),
  ),
];

const developCommands = (wiring: Wiring) => [
  Command.make('build', { folder, tgz }, ({ folder: built, ...flags }) =>
    build(wiring)(built, flags).pipe(oneShot(wiring)),
  ).pipe(
    Command.withDescription(
      "Build a Plugin's folder into its Package, in dist/package/",
    ),
  ),
  Command.make(
    'release',
    { folder, message, check: checkOnly },
    ({ folder: released, ...flags }) =>
      release(wiring)(released, flags).pipe(oneShot(wiring)),
  ).pipe(
    Command.withDescription(
      "Log a Plugin as it builds now as its newest release, in its folder's releases.json, with a note of what changed",
    ),
  ),
  Command.make(
    'releases',
    {
      folder: pluginsFolder,
      out,
      baseUrl,
      github,
      requireLogged,
      cli: cliFolder,
    },
    ({ folder: built, ...flags }) =>
      releases(wiring)(built, flags).pipe(oneShot(wiring)),
  ).pipe(
    Command.withDescription(
      'Build every Plugin in a folder and write the asset of each, and the list of them, for a Cloud to serve',
    ),
  ),
  Command.make('check', { folder }, (given) =>
    check(wiring)(given.folder).pipe(oneShot(wiring)),
  ).pipe(
    Command.withDescription(
      'Check a Plugin before a Release: its types, its tests, a build, and its tables against the version before',
    ),
  ),
];

const root = (wiring: Wiring) => {
  const place = placeOf(wiring.defaults);
  return Command.make(
    'ke-connect',
    { ...place, port, heartbeat, devtools },
    (flags) => serve(wiring)(flags).pipe(Effect.catch(exitWith)),
  ).pipe(
    Command.withDescription(
      'Run this machine as a Computer: signed in, reachable through its tunnel, sending its Heartbeat and running your Plugins',
    ),
    Command.withSubcommands([
      { group: 'This Computer', commands: runCommands(wiring, place) },
      { group: 'Your Plugins', commands: pluginCommands(wiring, place) },
      { group: 'Making a Plugin', commands: developCommands(wiring) },
    ]),
  );
};

export const run = (wiring: Wiring) =>
  Command.runWith(root(wiring), { version: wiring.version })(
    process.argv.slice(2),
  ).pipe(Effect.provide(NodeServices.layer), NodeRuntime.runMain);
