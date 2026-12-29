import { Duration, Effect, Queue, Redacted, Stream } from 'effect';
import type { ComputerSeen } from '@kestack/connect-contracts/cloud-server/for-connect-server';
import type { LiveInstance, SelfOf } from '@kestack/kabuki/types';
import { Cloud } from '../services/cloud/contract/index.ts';
import { Launcher } from '../services/launcher/contract/index.ts';
import { Tunnel } from '../services/tunnel/contract/index.ts';
import type { Server } from './actor.ts';
import type { AppsSeen } from './children/actor-apps/index.ts';
import type { Computer, Pace, ServerShape } from './shape.ts';
import {
  checkInWait,
  statusReport,
  statusSaid,
  waitAfter,
} from './shared/index.ts';

const STOPPED = 'This computer was stopped';

type Self = SelfOf<typeof ServerShape>;

const sleep = (millis: number) => Effect.sleep(Duration.millis(millis));

const wait = (pace: Pace, tries: number) => sleep(waitAfter(pace, tries));

const orElse = <B, R2>(instead: Effect.Effect<B, never, R2>) =>
  Effect.catchCause((cause) =>
    Effect.andThen(Effect.logWarning(cause), instead),
  );

export const meetCloud = (self: Self) =>
  Effect.gen(function* () {
    const { model } = yield* self.get;
    yield* wait(model.pace, model.tries.cloud);
    const part = yield* (yield* Cloud).about;
    yield* self.send({ _tag: 'CloudReached', part });
  }).pipe(orElse(self.send({ _tag: 'CloudNotReached' })));

export const meetLauncher = (self: Self) =>
  Effect.gen(function* () {
    const { model } = yield* self.get;
    yield* wait(model.pace, model.tries.launcher);
    const part = yield* (yield* Launcher).about;
    yield* self.send({ _tag: 'LauncherReached', part });
  }).pipe(orElse(self.send({ _tag: 'LauncherNotReached' })));

export const openTunnel = (self: Self) =>
  Effect.gen(function* () {
    const { model, state } = yield* self.get;
    yield* wait(model.pace, state._tag === 'Connecting' ? state.tries : 0);
    const opened = yield* (yield* Tunnel).open;
    yield* Effect.log(`Reachable at ${opened.address}`);
    yield* self.send({ _tag: 'TunnelOpened', address: opened.address });
    const why = yield* opened.closed;
    yield* Effect.logWarning(why);
    yield* self.send({ _tag: 'TunnelClosed', why });
  }).pipe(
    Effect.scoped,
    Effect.catchTag('TunnelFailed', ({ message }) =>
      Effect.andThen(
        Effect.logWarning(message),
        self.send({ _tag: 'TunnelFailed', why: message }),
      ),
    ),
    orElse(self.send({ _tag: 'TunnelFailed', why: 'The tunnel broke' })),
  );

const othersKeyHidden =
  (here: string) =>
  ({ status, ...computer }: ComputerSeen): Computer => ({
    ...computer,
    status:
      status._tag === 'Online' && computer.computerId !== here
        ? { ...status, key: Redacted.make(status.key) }
        : { _tag: 'Away' },
  });

export const checkIn = (self: Self) =>
  Effect.gen(function* () {
    const server = yield* self.get;
    yield* sleep(checkInWait(server));
    const answer = yield* (yield* Cloud).checkIn({
      computerId: server.model.computerId,
      serverSha256: server.model.sha256,
      status: statusReport(server),
    });
    const told = statusSaid(server);
    switch (answer._tag) {
      case 'Run':
        return yield* self.send({
          _tag: 'CheckedIn',
          told,
          wanted: answer.apps,
          computers: (answer.computers ?? []).map(
            othersKeyHidden(server.model.computerId),
          ),
        });
      case 'Update':
        return yield* self.send({ _tag: 'UpdateAsked', told });
      case 'Stop':
        return yield* self.send({ _tag: 'StopAsked', why: STOPPED });
    }
  }).pipe(
    Effect.catchTag('CloudRefused', ({ message }) =>
      self.send({ _tag: 'StopAsked', why: message }),
    ),
    orElse(self.send({ _tag: 'NotCheckedIn' })),
  );

export const checkWithCloud = (self: Self) =>
  Effect.gen(function* () {
    const { model } = yield* self.get;
    yield* wait(model.pace, model.tries.check);
    yield* (yield* Launcher).checkWithCloud;
    yield* self.send({ _tag: 'CheckedWithCloud' });
  }).pipe(orElse(self.send({ _tag: 'CheckFailed' })));

type Apps = LiveInstance<typeof Server>['children']['apps'];

const NONE: AppsSeen = { apps: [], leftBehind: [] };

const seenBy = (apps: Apps): Stream.Stream<AppsSeen> =>
  apps === undefined
    ? Stream.succeed(NONE)
    : Stream.unwrap(Effect.map(apps.operations.apps(), Stream.fromQueue)).pipe(
        Stream.catch(() => Stream.empty),
      );

export const appsHere = (server: LiveInstance<typeof Server>) =>
  Stream.callback<Apps>((queue) =>
    Effect.acquireRelease(
      Effect.sync(() => {
        const offer = () => void Queue.offerUnsafe(queue, server.children.apps);
        offer();
        return server.subscribe(offer);
      }),
      (leave) => Effect.sync(leave),
    ),
  ).pipe(Stream.changes, Stream.switchMap(seenBy));
