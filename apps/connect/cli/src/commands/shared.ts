import { Data, Effect, type Layer, Option, Schedule } from 'effect';
import { type ComputerFolders, computerFolders } from '../folders/index.js';
import { reach } from '../services/control/real/index.js';
import type { Cloudflared } from '../services/cloudflared/contract/index.js';
import type { Computer } from '../services/computer/contract/index.js';
import type { Downloads } from '../services/downloads/contract/index.js';
import type { Heartbeat } from '../services/heartbeat/contract/index.js';
import type { Locks } from '../services/locks/contract/index.js';
import type { Releases } from '../services/releases/contract/index.js';
import type { Runner } from '../services/runner/contract/index.js';
import type { Server } from '../services/server/contract/index.js';
import type { SignIn } from '../services/sign-in/contract/index.js';
import type { Store } from '../services/store/contract/index.js';

const STOPPING = '30 seconds';

export interface Wiring {
  readonly version: string;
  readonly account: (
    own: ComputerFolders,
    cloud: string,
  ) => Layer.Layer<Store | SignIn | Heartbeat, unknown>;
  readonly running: (
    own: ComputerFolders,
    cloud: string,
  ) => Layer.Layer<
    Server | Cloudflared | Runner | Computer | Releases | Downloads | Locks,
    unknown
  >;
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
