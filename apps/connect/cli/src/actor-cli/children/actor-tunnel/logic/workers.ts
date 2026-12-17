import { randomBytes } from 'node:crypto';
import { Duration, Effect, Equal, Queue, Stream } from 'effect';
import type { SelfOf, WorkersOf } from '@kestack/kabuki/types';
import { Cloudflared } from '../../../../services/cloudflared/contract/index.js';
import { Server } from '../../../../services/server/contract/index.js';
import {
  keysOf,
  livePluginsOf,
  routeOf,
  type TunnelShape,
} from './shared/index.js';

type TunnelSelf = SelfOf<typeof TunnelShape>;

const REOPEN_AFTER = Duration.seconds(5);

const REOPEN_LIMITED_AFTER = Duration.minutes(2);

const KEY_GRACE = Duration.minutes(2);

export const newKey = () => randomBytes(32).toString('base64url');

const server = (self: TunnelSelf) =>
  Effect.gen(function* () {
    const listening = yield* Server;
    let now = yield* self.get;
    const first = newKey();
    const port = yield* Effect.result(
      listening.listen({
        port: now.model.settings.port,
        keys: () => (now.model.key === '' ? [first] : keysOf(now)),
        computer: () => now.props.computerId,
        route: (plugin) => routeOf(now.props.routes, plugin),
        restart: (plugin) =>
          Effect.asVoid(self.send({ _tag: 'RestartAsked', plugin })),
        live: (plugin) =>
          Stream.unwrap(Effect.map(self.changes, Stream.fromQueue)).pipe(
            Stream.map(({ props }) => livePluginsOf(props.plugins, plugin)),
            Stream.changesWith((a, b) => Equal.equals(a, b)),
          ),
        report: Effect.asVoid(self.send({ _tag: 'ReportAsked' })),
      }),
    );
    if (port._tag === 'Failure')
      return yield* self.send({
        _tag: 'PortFailed',
        reason: port.failure.message,
      });
    yield* Effect.log(`Listening on 127.0.0.1:${port.success}`);
    yield* self.send({ _tag: 'PortOpened', port: port.success, key: first });
    const changes = yield* self.changes;
    while (true) now = yield* Queue.take(changes);
  });

const cloudflared = (self: TunnelSelf) =>
  Effect.gen(function* () {
    const tunnels = yield* Cloudflared;
    const { model } = yield* self.get;
    if (model.listening === null) return;
    const opened = yield* Effect.result(tunnels.open(model.listening));
    if (opened._tag === 'Failure') {
      yield* Effect.logWarning(
        `Could not open the tunnel: ${opened.failure.message}`,
      );
      yield* Effect.sleep(
        opened.failure.rateLimited === true
          ? REOPEN_LIMITED_AFTER
          : REOPEN_AFTER,
      );
      return yield* self.send({ _tag: 'TunnelDown' });
    }
    yield* Effect.log(`Tunnel at ${opened.success.url}`);
    yield* self.send({ _tag: 'TunnelUp', url: opened.success.url });
    yield* opened.success.closed;
    yield* Effect.logWarning('cloudflared stopped; starting it again');
    yield* self.send({ _tag: 'TunnelDown' });
  }).pipe(Effect.scoped);

const reachability = (self: TunnelSelf) =>
  Effect.gen(function* () {
    const tunnels = yield* Cloudflared;
    const { model, state } = yield* self.get;
    if (state._tag !== 'Active') return;
    yield* Effect.sleep(Duration.millis(model.settings.reachEvery));
    const reached = yield* tunnels.reachable(state.url);
    if (!reached)
      yield* Effect.logWarning(
        `The tunnel at ${state.url} could not be reached`,
      );
    yield* self.send({
      _tag: reached ? 'TunnelReachable' : 'TunnelUnreachable',
    });
  }).pipe(Effect.forever);

const keyRotation = (self: TunnelSelf) =>
  Effect.flatMap(self.get, ({ model }) =>
    Effect.sleep(Duration.millis(model.settings.rotateKeyEvery)).pipe(
      Effect.andThen(
        Effect.suspend(() => self.send({ _tag: 'KeyRotated', key: newKey() })),
      ),
      Effect.forever,
    ),
  );

const keyGrace = (self: TunnelSelf, key: string) =>
  Effect.sleep(KEY_GRACE).pipe(
    Effect.andThen(self.send({ _tag: 'KeyGraceEnded', key })),
  );

export const workers: WorkersOf<typeof TunnelShape> = {
  server: { run: server },
  cloudflared: {
    each: ({ model }) =>
      model.listening === null ? [] : [String(model.opening)],
    run: cloudflared,
  },
  reachability: {
    while: ({ state }) => state._tag === 'Active',
    run: reachability,
  },
  keyRotation: {
    while: ({ model }) => model.listening !== null,
    run: keyRotation,
  },
  keyGrace: {
    each: ({ model }) =>
      model.previousKey === null ? [] : [model.previousKey],
    run: keyGrace,
  },
};
