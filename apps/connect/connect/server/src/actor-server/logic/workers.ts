import { Duration, Effect } from 'effect';
import type { SelfOf, WorkersOf } from '@kestack/kabuki/types';
import { Cloud } from '../../services/cloud/contract/index.ts';
import { Launcher } from '../../services/launcher/contract/index.ts';
import { Tunnel } from '../../services/tunnel/contract/index.ts';
import { reportOf } from './shared/index.ts';
import type { Pace, ServerShape } from './shared/index.ts';

type Self = SelfOf<typeof ServerShape>;

const wait = ({ again, longest }: Pace, tries: number) =>
  tries === 0
    ? Effect.void
    : Effect.sleep(
        Duration.millis(Math.min(again * 2 ** (tries - 1), longest)),
      );

const orElse = <B, R2>(instead: Effect.Effect<B, never, R2>) =>
  Effect.catchCause((cause) =>
    Effect.andThen(Effect.logWarning(cause), instead),
  );

const meetCloud = (self: Self) =>
  Effect.gen(function* () {
    const { model } = yield* self.get;
    yield* wait(model.pace, model.tries.cloud);
    const part = yield* (yield* Cloud).about;
    yield* self.send({ _tag: 'CloudReached', part });
  }).pipe(orElse(self.send({ _tag: 'CloudNotReached' })));

const meetLauncher = (self: Self) =>
  Effect.gen(function* () {
    const { model } = yield* self.get;
    yield* wait(model.pace, model.tries.launcher);
    const part = yield* (yield* Launcher).about;
    yield* self.send({ _tag: 'LauncherReached', part });
  }).pipe(orElse(self.send({ _tag: 'LauncherNotReached' })));

const openTunnel = (self: Self) =>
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

const tellCloud = (self: Self) =>
  Effect.gen(function* () {
    const server = yield* self.get;
    const status = reportOf(server);
    if (status === null) return;
    const { model } = server;
    yield* wait(model.pace, model.tries.tell);
    yield* (yield* Cloud).updateComputer({
      computerId: model.computerId,
      name: model.name,
      connectVersion: model.version,
      status,
    });
    yield* self.send({ _tag: 'Told', told: JSON.stringify(status) });
  }).pipe(
    Effect.catchTag('CloudRefused', ({ message }) =>
      self.send({ _tag: 'StopAsked', why: message }),
    ),
    orElse(self.send({ _tag: 'TellFailed' })),
  );

const checkWithCloud = (self: Self) =>
  Effect.gen(function* () {
    const { model } = yield* self.get;
    yield* wait(model.pace, model.tries.check);
    yield* (yield* Launcher).checkWithCloud;
    yield* self.send({ _tag: 'CheckedWithCloud' });
  }).pipe(orElse(self.send({ _tag: 'CheckFailed' })));

export const workers: WorkersOf<typeof ServerShape> = {
  tunnel: {
    each: ({ model, state }) =>
      state._tag === 'Connecting' || state._tag === 'Online'
        ? [`${model.tunnel}`]
        : [],
    run: openTunnel,
  },
  tell: {
    each: (server) => {
      const report = reportOf(server);
      const told = JSON.stringify(report);
      return report === null || told === server.model.told
        ? []
        : [`${told}#${server.model.tries.tell}`];
    },
    run: tellCloud,
  },
  check: {
    each: ({ model, state }) =>
      state._tag === 'Outdated' || state._tag === 'Stopping'
        ? [`${state._tag}#${model.tries.check}`]
        : [],
    run: checkWithCloud,
  },
};

export const startingWorkers: WorkersOf<typeof ServerShape, 'Starting'> = {
  cloud: {
    each: ({ model }) => (model.cloud === null ? [`${model.tries.cloud}`] : []),
    run: meetCloud,
  },
  launcher: {
    each: ({ model }) =>
      model.launcher === null ? [`${model.tries.launcher}`] : [],
    run: meetLauncher,
  },
};
