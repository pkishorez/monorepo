import {
  appendFileSync,
  existsSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  truncateSync,
} from 'node:fs';
import { hostname } from 'node:os';
import { join, resolve } from 'node:path';
import {
  Console,
  Data,
  Effect,
  Layer,
  Logger,
  Option,
  Schedule,
  Stream,
} from 'effect';
import { PACKAGE_FILE } from '@kestack/connect-plugin';
import { DEFAULT_ORIGINS } from '@kestack/connect-plugin/link';
import {
  type AddSource,
  ComputerRegistry,
  layer as folderLayer,
} from '@kestack/connect-registry/folder';
import { Connect, type Input, type Why } from './actor-connect/index.js';
import { attach, headless } from './devtools/index.js';
import {
  type Commands,
  OUTDATED_EXIT,
  run as runCommands,
  type ServeFlags,
} from './commands/index.js';
import {
  type ComputerFolders,
  computerFolders,
  computerName,
  computerNames,
  createFolders,
  hostName,
} from './folders/index.js';
import { layer as cloudLayer } from './services/cloud/real/index.js';
import { Cloud } from './services/cloud/contract/index.js';
import { layer as computerLayer } from './services/computer/real/index.js';
import {
  CLOUDFLARED_FILE,
  layer as cloudflaredLayer,
} from './services/cloudflared/real/index.js';
import { hold, reach } from './services/control/real/index.js';
import { Control } from './services/control/contract/index.js';
import { Downloads } from './services/downloads/contract/index.js';
import { layer as downloadsLayer } from './services/downloads/real/index.js';
import { layer as locksLayer } from './services/locks/real/index.js';
import { layer as pluginsLayer } from './services/plugins/real/index.js';
import {
  catalogNames,
  layer as registryLayer,
} from './services/registry/real/index.js';
import { layer as serverLayer } from './services/server/real/index.js';
import { SignIn } from './services/sign-in/contract/index.js';
import { layer as signInLayer } from './services/sign-in/real/index.js';
import { Store } from './services/store/contract/index.js';
import {
  layer as storeLayer,
  readConnection,
} from './services/store/real/index.js';

const version = (
  JSON.parse(
    readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
  ) as { readonly version: string }
).version;

const MOST_LOG_BYTES = 10 * 1024 * 1024;
const UNUSED = '30 days';
const STOPPING = '30 seconds';
const ROTATE_KEY_EVERY = 60 * 60 * 1000;
const REACH_EVERY = 60 * 1000;
const FIRST_RETRY_AFTER = 1000;

class ConnectionStopped extends Data.TaggedError('ConnectionStopped')<{
  readonly message: string;
  readonly exitCode?: number;
}> {}

const logsTo = (file: string) =>
  Logger.layer(
    [
      Effect.sync(() => {
        if (existsSync(file) && statSync(file).size > MOST_LOG_BYTES)
          truncateSync(file, 0);
        return Logger.map(Logger.formatLogFmt, (line) =>
          appendFileSync(file, `${line}\n`, { mode: 0o600 }),
        );
      }),
    ],
    { mergeWithExisting: true },
  ) satisfies Layer.Layer<never>;

const accountLayer = (own: ComputerFolders, cloud: string) => {
  const store = storeLayer({
    db: own.db,
    backups: own.backups,
    version,
    host: hostname(),
    shortHost: hostName(),
  });
  const signIn = signInLayer({ cloud, version }).pipe(
    Layer.provideMerge(store),
  );
  return cloudLayer({ cloud, version }).pipe(Layer.provideMerge(signIn));
};

const LEFT_BEFORE_PACKAGES = /^(releases|cloudflared-.+)$/;

const runningLayer = (own: ComputerFolders, cloud: string) => {
  const locks = locksLayer;
  const downloads = downloadsLayer(own.downloads).pipe(
    Layer.provideMerge(locks),
  );
  const registry = registryLayer({
    folder: own.registry,
    cache: own.cache,
    cloud,
  });
  return Layer.mergeAll(
    serverLayer,
    cloudflaredLayer,
    pluginsLayer(own.cache),
    computerLayer,
  ).pipe(Layer.provideMerge(registry), Layer.provideMerge(downloads));
};

const forgetOldCache = (cache: string) =>
  Effect.sync(() =>
    existsSync(cache)
      ? readdirSync(cache).filter((entry) => LEFT_BEFORE_PACKAGES.test(entry))
      : [],
  ).pipe(
    Effect.flatMap((old) =>
      Effect.filter(old, (entry) =>
        Effect.try(() =>
          rmSync(join(cache, entry), { recursive: true, force: true }),
        ).pipe(
          Effect.as(true),
          Effect.catch((error) =>
            Effect.as(
              Effect.logWarning(`Could not delete ${entry}`, error),
              false,
            ),
          ),
        ),
      ),
    ),
    Effect.flatMap((old) =>
      old.length === 0
        ? Effect.void
        : Effect.log(`Deleted what older versions kept: ${old.join(', ')}`),
    ),
  );

const prune = Effect.flatMap(Downloads, (downloads) =>
  downloads.prune({
    olderThan: UNUSED,
    keep: [CLOUDFLARED_FILE],
  }),
).pipe(
  Effect.flatMap((removed) =>
    removed.length === 0
      ? Effect.void
      : Effect.log(
          `Deleted downloads unused for ${UNUSED}: ${removed.join(', ')}`,
        ),
  ),
  Effect.catch((error) =>
    Effect.logWarning('Could not prune the downloads', error),
  ),
);

const stoppedBecause = (why: Why, name: string) =>
  Effect.gen(function* () {
    switch (why._tag) {
      case 'Removed':
        yield* Effect.flatMap(SignIn, (signIn) => signIn.signOut);
        return yield* new ConnectionStopped({
          message: `${name} was removed from the app, so it signed out and stopped. Run \`ke-connect remove ${name}\` to delete it here too, then serve again as a new Connection.`,
        });
      case 'Outdated':
        return yield* new ConnectionStopped({
          message: why.line,
          exitCode: OUTDATED_EXIT,
        });
      case 'Failed':
        return yield* new ConnectionStopped({ message: why.reason });
      case 'Requested':
        return yield* Effect.log(`${name} stopped`);
    }
  });

const foldersOf = (name: string) =>
  Effect.try({
    try: () => computerFolders(name),
    catch: (cause) =>
      new ConnectionStopped({
        message: cause instanceof Error ? cause.message : String(cause),
      }),
  });

const serve = (flags: ServeFlags) =>
  Effect.gen(function* () {
    const own = yield* foldersOf(flags.name);
    const held = yield* hold(own.sockets.control, flags.name).pipe(
      Effect.provide(locksLayer),
      Effect.mapError(
        (error) =>
          new ConnectionStopped({
            message: `Could not hold the control socket: ${error.message}`,
          }),
      ),
    );
    if (held._tag === 'AlreadyRunning') {
      const url = yield* held.client.status().pipe(
        Effect.map((status) => status.url),
        Effect.catchTag('RpcClientError', () => Effect.succeed(null)),
      );
      return yield* Console.log(
        `${flags.name} is already running at ${url ?? 'no address yet'}`,
      );
    }
    createFolders([own.home, own.cache, own.sockets.folder]);
    const serving = Effect.gen(function* () {
      yield* Effect.log(`ke-connect ${version}: ${flags.name}`);
      yield* Effect.log(`Its folder is ${own.home}`);
      const context = yield* Layer.build(
        Layer.mergeAll(
          accountLayer(own, flags.cloud),
          runningLayer(own, flags.cloud),
          Layer.succeed(Control, held.control),
        ),
      );
      yield* forgetOldCache(own.cache);
      yield* prune.pipe(Effect.provideContext(context));
      const app = yield* headless(Connect, {
        name: 'ke-connect',
        input: {
          connection: {
            name: flags.name,
            computerName: computerName(flags.name),
            cloud: flags.cloud,
            version,
          },
          settings: {
            heartbeatEvery: flags.heartbeat * 1000,
            firstRetryAfter: FIRST_RETRY_AFTER,
            tunnel: {
              port: flags.port,
              origins: [...DEFAULT_ORIGINS, ...flags.origins],
              reachEvery: REACH_EVERY,
              rotateKeyEvery: ROTATE_KEY_EVERY,
            },
            home: own.home,
            computerSocket: own.sockets.computer,
          },
        } satisfies Input,
        layer: Layer.succeedContext(context),
      });
      if (Option.isSome(flags.devtools)) {
        yield* attach(app, {
          url: flags.devtools.value,
          environment: hostName(),
          name: `ke-connect-${flags.name}`,
        });
        yield* Effect.log(
          `Shown in DevTools at ${flags.devtools.value}/kabuki`,
        );
      }
      const running = app.runtime;
      const root = () => running.root;
      const why = yield* running.changes.pipe(
        Stream.map(() => root()),
        Stream.merge(Stream.sync(root)),
        Stream.map(({ state }) => state),
        Stream.filter((state) => state._tag === 'Stopped'),
        Stream.runHead,
        Effect.map(Option.getOrThrow),
        Effect.map(({ why: stopped }) => stopped),
      );
      yield* stoppedBecause(why, flags.name).pipe(
        Effect.provideContext(context),
      );
    });
    yield* Effect.raceFirst(
      serving,
      held.stopping.pipe(Effect.andThen(Effect.log(`${flags.name} stopped`))),
    ).pipe(Effect.provide(logsTo(own.log)));
  }).pipe(Effect.scoped);

const statusOf = (own: ComputerFolders) =>
  reach(own.sockets.control).pipe(
    Effect.flatMap((client) => client.status()),
    Effect.map((status) =>
      Option.some<{ readonly url: string | null }>(status),
    ),
    Effect.catchTag('RpcClientError', () => Effect.succeedSome({ url: null })),
    Effect.catchTag('NotRunning', () => Effect.succeedNone),
    Effect.scoped,
  );

const list = () =>
  Effect.gen(function* () {
    const names = computerNames();
    if (names.length === 0)
      return yield* Console.log(
        'No Computers yet; `ke-connect serve` makes one.',
      );
    for (const name of names) {
      const own = yield* foldersOf(name);
      const running = yield* statusOf(own);
      const kept = yield* readConnection(own.db).pipe(
        Effect.orElseSucceed(() => null),
      );
      yield* Console.log(
        [
          name,
          Option.isSome(running) ? 'running' : 'stopped',
          Option.flatMap(running, ({ url }) => Option.fromNullishOr(url)).pipe(
            Option.getOrElse(() => '-'),
          ),
          kept === null ? '-' : new Date(kept.startedAt).toISOString(),
        ].join('\t'),
      );
    }
  });

const stopRunning = (own: ComputerFolders) =>
  Effect.gen(function* () {
    yield* reach(own.sockets.control).pipe(
      Effect.flatMap((client) => client.stop()),
      Effect.ignore,
      Effect.scoped,
    );
    yield* statusOf(own).pipe(
      Effect.repeat({
        while: (running) => Option.isSome(running),
        schedule: Schedule.spaced('100 millis'),
      }),
      Effect.timeoutOrElse({
        duration: STOPPING,
        orElse: () =>
          Effect.fail(new Error(`${own.name} did not stop in ${STOPPING}`)),
      }),
    );
  });

const stop = (name: string) =>
  Effect.gen(function* () {
    const own = yield* foldersOf(name);
    if (Option.isNone(yield* statusOf(own)))
      return yield* Console.log(`${name} is not running`);
    yield* stopRunning(own);
    yield* Console.log(`Stopped ${name}`);
  });

const forgetEverywhere = (own: ComputerFolders, cloud: string) =>
  Effect.gen(function* () {
    const store = yield* Store;
    const kept = yield* store.connection;
    if (kept !== null)
      yield* Effect.flatMap(Cloud, (each) => each.remove(kept.id)).pipe(
        Effect.catch((error) =>
          Effect.logWarning(
            `Could not tell ${cloud} to remove ${own.name}; remove it from the app`,
            error,
          ),
        ),
      );
    yield* Effect.flatMap(SignIn, (signIn) => signIn.signOut);
    yield* store.forget;
  }).pipe(Effect.provide(accountLayer(own, cloud)), Effect.scoped);

const remove = (name: string, deleteData: boolean) =>
  Effect.gen(function* () {
    const own = yield* foldersOf(name);
    if (!existsSync(own.home))
      return yield* Effect.fail(new Error(`There is no Computer ${name}`));
    if (Option.isSome(yield* statusOf(own))) {
      yield* Console.log(`Stopping ${name}`);
      yield* stopRunning(own);
    }
    const kept = yield* readConnection(own.db).pipe(
      Effect.orElseSucceed(() => null),
    );
    if (kept !== null)
      yield* forgetEverywhere(own, kept.cloud).pipe(
        Effect.catch((error) =>
          Effect.logWarning(`Could not sign ${name} out`, error),
        ),
      );
    const deleted = deleteData
      ? [own.home, own.sockets.folder]
      : [
          own.db,
          `${own.db}-journal`,
          `${own.db}-wal`,
          `${own.db}-shm`,
          own.backups,
          own.log,
          own.sockets.folder,
        ];
    for (const path of deleted)
      if (path !== null) rmSync(path, { recursive: true, force: true });
    if (existsSync(own.home) && readdirSync(own.home).length === 0)
      rmSync(own.home, { recursive: true, force: true });
    yield* Console.log(
      deleteData || !existsSync(own.plugins)
        ? `Removed ${name}`
        : `Removed ${name}; its Instances' data is kept in ${own.plugins}`,
    );
  });

const sourceOf = (given: string): AddSource => {
  if (/^https?:\/\//.test(given)) return { url: given };
  const path = resolve(given);
  const built = join(path, 'dist', 'package');
  return {
    path:
      !existsSync(join(path, PACKAGE_FILE)) &&
      existsSync(join(built, PACKAGE_FILE))
        ? built
        : path,
  };
};

const inRegistry = <A, E>(
  name: string,
  use: (registry: ComputerRegistry['Service']) => Effect.Effect<A, E>,
  checksOfficial = false,
) =>
  Effect.gen(function* () {
    const own = yield* foldersOf(name);
    const kept = checksOfficial
      ? yield* readConnection(own.db).pipe(Effect.orElseSucceed(() => null))
      : null;
    const official =
      kept === null ? new Set<string>() : yield* catalogNames(kept.cloud);
    return yield* Effect.flatMap(ComputerRegistry, use).pipe(
      Effect.provide(
        folderLayer({
          folder: own.registry,
          cache: own.cache,
          reserved: Effect.succeed(official),
        }),
      ),
    );
  }).pipe(Effect.scoped);

const pluginAdd = (given: string, name: string) =>
  inRegistry(
    name,
    (registry) =>
      Effect.flatMap(registry.add(sourceOf(given)), (listing) =>
        Console.log(
          `Added ${listing.name} ${listing.hash.slice(0, 12)} to ${name}; ke-connect runs it as ${listing.name}/default within a few seconds of serving`,
        ),
      ),
    true,
  );

const pluginRemove = (plugin: string, name: string) =>
  inRegistry(name, (registry) =>
    Effect.flatMap(registry.remove(plugin), (removed) =>
      removed
        ? Console.log(`Removed ${plugin} from ${name}; its data is kept`)
        : Effect.fail(new Error(`${name} has no local Plugin ${plugin}`)),
    ),
  );

const pluginList = (name: string) =>
  inRegistry(name, (registry) =>
    Effect.flatMap(registry.list, (listings) =>
      listings.length === 0
        ? Console.log(
            `${name} has no local Plugins; \`ke-connect plugin add <path|url> ${name}\` adds one`,
          )
        : Effect.forEach(listings, (listing) =>
            Console.log(
              [listing.name, listing.hash.slice(0, 12), listing.about].join(
                '\t',
              ),
            ),
          ),
    ),
  );

export const commands: Commands = {
  serve,
  list,
  stop,
  remove,
  plugin: { add: pluginAdd, remove: pluginRemove, list: pluginList },
};

export const main = () => runCommands(commands, version);
