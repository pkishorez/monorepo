import { mkdirSync } from 'node:fs';
import { Console, Data, Effect, type Layer, Option, Schedule } from 'effect';
import { Prompt } from 'effect/cli';
import { type ComputerFolders, computerFolders } from '../folders/index.js';
import { reach } from '../services/control/real/index.js';
import type { Agents } from '../services/agents/contract/index.js';
import type { Build } from '../services/build/contract/index.js';
import type { Chats } from '../services/chats/contract/index.js';
import type { Cloudflared } from '../services/cloudflared/contract/index.js';
import type { Computer } from '../services/computer/contract/index.js';
import type { Door } from '../services/door/contract/index.js';
import type { Downloads } from '../services/downloads/contract/index.js';
import type { Heartbeat } from '../services/heartbeat/contract/index.js';
import type { Hub } from '../services/hub/contract/index.js';
import type { Live } from '../services/live/contract/index.js';
import type { Locks } from '../services/locks/contract/index.js';
import type { Releases } from '../services/releases/contract/index.js';
import type { Runner } from '../services/runner/contract/index.js';
import type { Secrets } from '../services/secrets/contract/index.js';
import type { Server } from '../services/server/contract/index.js';
import { SignIn } from '../services/sign-in/contract/index.js';
import type { Store } from '../services/store/contract/index.js';
import type { Target } from '../services/target/contract/index.js';
import { readConnection } from '../services/store/real/index.js';

const STOPPING = '30 seconds';

export interface Defaults {
  readonly name: string;
  readonly cloud: string;
}

export interface Wiring {
  readonly version: string;
  readonly ready: Effect.Effect<void>;
  readonly defaults: Defaults;
  readonly store: (own: ComputerFolders) => Layer.Layer<Store, unknown>;
  readonly account: (
    own: ComputerFolders,
    cloud: string,
  ) => Layer.Layer<Store | SignIn | Heartbeat | Hub, unknown>;
  readonly running: (
    own: ComputerFolders,
    cloud: string,
  ) => Layer.Layer<
    | Server
    | Cloudflared
    | Runner
    | Computer
    | Releases
    | Downloads
    | Locks
    | Agents
    | Secrets
    | Chats
    | Door
    | Target
    | Live,
    unknown,
    Store
  >;
  readonly build: Layer.Layer<Build>;
  readonly releases: (packages: string) => Layer.Layer<Releases>;
}

export interface AccountFlags {
  readonly name: string;
  readonly cloud: string;
}

export class ConnectionStopped extends Data.TaggedError('ConnectionStopped')<{
  readonly message: string;
  readonly exitCode?: number;
}> {}

export const foldersOf = (name: string) =>
  Effect.try({
    try: () => computerFolders(name),
    catch: (cause) =>
      new ConnectionStopped({
        message: cause instanceof Error ? cause.message : String(cause),
      }),
  });

export const statusOf = (own: ComputerFolders) =>
  reach(own.sockets.control).pipe(
    Effect.flatMap((client) => client.status()),
    Effect.map((status) =>
      Option.some<{ readonly url: string | null }>(status),
    ),
    Effect.catchTag('RpcClientError', () => Effect.succeedSome({ url: null })),
    Effect.catchTag('NotRunning', () => Effect.succeedNone),
    Effect.scoped,
  );

export const stopRunning = (own: ComputerFolders) =>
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

const signedIn = Effect.gen(function* () {
  const signIn = yield* SignIn;
  const saved = yield* signIn.saved;
  if (saved === null) yield* signIn.signIn;
});

export const withAccount =
  (wiring: Wiring, flags: AccountFlags) =>
  <A, E>(program: (own: ComputerFolders) => Effect.Effect<A, E, Store | Hub>) =>
    Effect.gen(function* () {
      const own = yield* foldersOf(flags.name);
      const kept = yield* readConnection(own.db).pipe(
        Effect.orElseSucceed(() => null),
      );
      yield* Effect.sync(() =>
        mkdirSync(own.home, { recursive: true, mode: 0o700 }),
      );
      return yield* Effect.andThen(signedIn, program(own)).pipe(
        Effect.provide(wiring.account(own, kept?.cloud ?? flags.cloud)),
        Effect.scoped,
      );
    });

export const confirmed = (message: string, yes: boolean) =>
  yes
    ? Effect.succeed(true)
    : Prompt.Confirm({ message }).pipe(
        Effect.tap((go) => (go ? Effect.void : Console.log('Nothing changed'))),
      );

export const hubFailed = (error: unknown) =>
  new Error(
    `Cloud did not answer: ${error instanceof Error ? error.message : String((error as { readonly _tag?: string } | null)?._tag ?? error)}`,
  );
