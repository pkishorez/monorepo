import {
  appendFileSync,
  existsSync,
  readdirSync,
  rmSync,
  statSync,
  truncateSync,
} from 'node:fs';
import { join } from 'node:path';
import { Console, Effect, Layer, Logger, Option, Stream } from 'effect';
import type { ComputerKind } from '@kestack/connect-plugin-contract/shared';
import { RESTART_EXIT } from '../../launcher/index.mjs';
import { Cli, type Input, type Why } from '../../actor-cli/index.js';
import { attach, headless } from '../../devtools/index.js';
import { computerName, createFolders, hostName } from '../../folders/index.js';
import { CLOUDFLARED_FILE } from '../../services/cloudflared/real/index.js';
import { Control } from '../../services/control/contract/index.js';
import { hold } from '../../services/control/real/index.js';
import { Downloads } from '../../services/downloads/contract/index.js';
import { Live } from '../../services/live/contract/index.js';
import { layer as locksLayer } from '../../services/locks/real/index.js';
import { SignIn } from '../../services/sign-in/contract/index.js';
import { ConnectionStopped, foldersOf, type Wiring } from '../shared.js';

const RESTARTING =
  'Restarting onto the newest Connect. Without its launcher, run `npm i -g @kestack/connect@latest`, then start ke-connect again.';

const MOST_LOG_BYTES = 10 * 1024 * 1024;
const UNUSED = '30 days';
const ROTATE_KEY_EVERY = 60 * 60 * 1000;
const REACH_EVERY = 60 * 1000;
const FIRST_RETRY_AFTER = 1000;
const RELEASES_EVERY = 15 * 1000;
const LEFT_BEFORE_PACKAGES = /^(releases|cloudflared-.+)$/;
const OLD_PACKAGE = /^[0-9a-f]{64}$/;

const kindOf = (platform: NodeJS.Platform): ComputerKind =>
  platform === 'darwin' ? 'mac' : platform === 'win32' ? 'windows' : 'linux';

const oldPackagesOf = (cache: string) => {
  const packages = join(cache, 'packages');
  return existsSync(packages)
    ? readdirSync(packages)
        .filter((entry) => OLD_PACKAGE.test(entry))
        .map((entry) => join('packages', entry))
    : [];
};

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

const forgetOldCache = (cache: string) =>
  Effect.sync(() =>
    existsSync(cache)
      ? [
          ...readdirSync(cache).filter((entry) =>
            LEFT_BEFORE_PACKAGES.test(entry),
          ),
          ...oldPackagesOf(cache),
        ]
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
          message: `${name} was removed in the Hub, so it signed out and stopped. Run \`ke-connect forget --name ${name}\` to delete it here too, then run it again as a new Computer.`,
        });
      case 'Outdated':
        return yield* new ConnectionStopped({
          message: why.line,
          exitCode: RESTART_EXIT,
        });
      case 'Updating':
        return yield* new ConnectionStopped({
          message: RESTARTING,
          exitCode: RESTART_EXIT,
        });
      case 'Failed':
        return yield* new ConnectionStopped({ message: why.reason });
      case 'Requested':
        return yield* Effect.log(`${name} stopped`);
    }
  });

export const serve = (wiring: Wiring) => (flags: RunFlags) =>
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
      yield* Effect.log(`ke-connect ${wiring.version}: ${flags.name}`);
      yield* Effect.log(`Its folder is ${own.home}`);
      const context = yield* Layer.build(
        Layer.mergeAll(
          wiring
            .running(own, flags.cloud)
            .pipe(Layer.provideMerge(wiring.account(own, flags.cloud))),
          Layer.succeed(Control, held.control),
        ),
      );
      yield* forgetOldCache(own.cache);
      yield* prune.pipe(Effect.provideContext(context));
      const app = yield* headless(Cli, {
        name: 'ke-connect',
        input: {
          connection: {
            name: flags.name,
            computerName: computerName(flags.name),
            cloud: flags.cloud,
            version: wiring.version,
            kind: kindOf(process.platform),
          },
          settings: {
            heartbeatEvery: flags.heartbeat * 1000,
            firstRetryAfter: FIRST_RETRY_AFTER,
            releasesEvery: RELEASES_EVERY,
            tunnel: {
              port: flags.port,
              reachEvery: REACH_EVERY,
              rotateKeyEvery: ROTATE_KEY_EVERY,
            },
            home: own.home,
            computerSocket: own.sockets.computer,
          },
        } satisfies Input,
        layer: Layer.succeedContext(context),
      });
      yield* Effect.flatMap(Live, (live) =>
        live.reach({
          chats: () => {
            const root = app.runtime.root;
            return root._tag === 'SignedIn' ? root.children.chats : undefined;
          },
          cli: () => {
            const root = app.runtime.root;
            return root._tag === 'SignedIn'
              ? { plugins: root.children.plugins, send: root.send }
              : undefined;
          },
          changes: Stream.unwrap(
            Effect.map(app.runtime.changes, Stream.fromQueue),
          ),
        }),
      ).pipe(Effect.provideContext(context));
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
      const roots = Stream.unwrap(
        Effect.map(running.changes, Stream.fromQueue),
      ).pipe(
        Stream.map(() => root()),
        Stream.merge(Stream.sync(root)),
      );
      yield* roots.pipe(
        Stream.filter(({ model }) => model.answeredAt !== null),
        Stream.runHead,
        Effect.andThen(wiring.ready),
        Effect.forkScoped,
      );
      const why = yield* roots.pipe(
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

export interface RunFlags {
  readonly name: string;
  readonly port: number;
  readonly cloud: string;
  readonly heartbeat: number;
  readonly devtools: Option.Option<string>;
}
