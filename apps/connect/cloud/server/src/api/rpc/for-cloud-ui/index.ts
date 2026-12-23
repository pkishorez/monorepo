import { Effect, Layer } from 'effect';
import { Authz } from '@kestack/auth-toolkit';
import type { RpcGuard } from '@kestack/auth-toolkit/server';
import {
  CloudServerForCloudUi,
  PATH,
  Refused,
  VERSION,
} from '@kestack/connect-contracts/cloud-server/for-cloud-ui';
import type { Status } from '@kestack/connect-contracts/cloud-server/for-cloud-ui';
import { server } from '@kestack/rpc-toolkit/rpc/http';
import { Computers } from '../../../services/computers/contract/index.ts';
import type { Computer } from '../../../services/computers/contract/index.ts';
import { Releases } from '../../../services/releases/contract/index.ts';
import { about } from '../shared/index.ts';

const computerStatus = ({ state, connect }: Computer): Status => {
  if (state === 'Stopped') return { _tag: 'Stopped' };
  return (
    connect?.status ?? {
      _tag: 'Offline',
      why: 'Connect has not started on it yet',
    }
  );
};

const userId = Effect.map(Authz.User, ({ user }) => user.id);

const refused = ({ message }: { readonly message: string }) =>
  new Refused({ why: message });

const handlers = CloudServerForCloudUi.toLayer({
  About: () => Effect.succeed({ ...about, version: VERSION }),
  Computers: () =>
    Effect.gen(function* () {
      const computers = yield* (yield* Computers).list(yield* userId);
      return computers.map((computer) => ({
        computerId: computer.computerId,
        name: computer.name,
        status: computerStatus(computer),
        connectVersion: computer.connect?.version ?? null,
        launcherVersion: computer.launcher.version,
        problem: computer.launcher.problem,
        lastHeardAt: computer.lastHeardAt,
        apps: computer.apps,
      }));
    }),
  Releases: () =>
    Effect.gen(function* () {
      return yield* (yield* Releases).seenBy(yield* userId);
    }),
  SetApp: ({ computerId, app, on }) =>
    Effect.gen(function* () {
      const user = yield* userId;
      if (on) {
        const { yours } = yield* (yield* Releases).seenBy(user);
        if (!Object.hasOwn(yours.apps, app))
          return yield* new Refused({
            why: `${app} is not in the versions you are on`,
          });
      }
      yield* (yield* Computers)
        .setApp({ userId: user, computerId, app, on })
        .pipe(Effect.mapError(refused));
    }),
  Update: () =>
    Effect.gen(function* () {
      yield* (yield* Releases).update(yield* userId);
    }),
  StopComputer: ({ computerId }) =>
    Effect.gen(function* () {
      yield* (yield* Computers)
        .stop({ userId: yield* userId, computerId })
        .pipe(Effect.mapError(refused));
    }),
  StartComputer: ({ computerId }) =>
    Effect.gen(function* () {
      yield* (yield* Computers)
        .start({ userId: yield* userId, computerId })
        .pipe(Effect.mapError(refused));
    }),
  RemoveComputer: ({ computerId }) =>
    Effect.gen(function* () {
      yield* (yield* Computers)
        .remove({ userId: yield* userId, computerId })
        .pipe(Effect.mapError(refused));
    }),
});

export const handlersForCloudUi = (
  guard: RpcGuard,
  services: Layer.Layer<Computers | Releases>,
) => ({
  path: PATH,
  answer: server(
    CloudServerForCloudUi,
    Layer.merge(Layer.provide(handlers, services), guard),
  ),
});
