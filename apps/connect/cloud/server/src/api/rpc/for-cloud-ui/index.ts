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
import { phoneAppsHandler } from './phone-apps.ts';

const computerStatus = ({ state, connect }: Computer): Status => {
  if (state === 'Stopped') return { _tag: 'Stopped' };
  return (
    connect?.status ?? {
      _tag: 'Offline',
      why: 'Connect starts on it within a minute',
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
  AddApp: ({ app }) =>
    Effect.gen(function* () {
      yield* (yield* Releases)
        .addApp(yield* userId, app)
        .pipe(Effect.mapError(refused));
    }),
  RemoveApp: ({ app }) =>
    Effect.gen(function* () {
      const user = yield* userId;
      yield* (yield* Computers).removeApp(user, app);
      yield* (yield* Releases).removeApp(user, app);
    }),
  SetApp: ({ computerId, app, state }) =>
    Effect.gen(function* () {
      const user = yield* userId;
      if (state === 'Running') {
        const { yours } = yield* (yield* Releases).seenBy(user);
        if (!Object.hasOwn(yours.apps, app))
          return yield* new Refused({
            why: `Add ${app} to your Apps first.`,
          });
      }
      yield* (yield* Computers)
        .setApp({ userId: user, computerId, app, state })
        .pipe(Effect.mapError(refused));
    }),
  Update: () =>
    Effect.gen(function* () {
      yield* (yield* Releases).update(yield* userId);
    }),
  UpdateApp: ({ app }) =>
    Effect.gen(function* () {
      yield* (yield* Releases)
        .updateApp(yield* userId, app)
        .pipe(Effect.mapError(refused));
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
  answer: phoneAppsHandler(
    server(
      CloudServerForCloudUi,
      Layer.merge(Layer.provide(handlers, services), guard),
    ),
  ),
});
