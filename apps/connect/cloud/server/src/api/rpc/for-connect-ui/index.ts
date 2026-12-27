import { Effect, Layer } from 'effect';
import type { RpcGuard } from '@kestack/auth-toolkit/server';
import {
  CloudServerForConnectUiAnswers,
  PATH,
  PROVIDED,
  Refused,
} from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import type { Status } from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import { changesBetween } from '@kestack/connect-releases';
import type { ReleasedApp } from '@kestack/connect-releases';
import { server } from '@kestack/rpc-toolkit/rpc/http';
import { Computers } from '../../../services/computers/contract/index.ts';
import type { Computer } from '../../../services/computers/contract/index.ts';
import { Releases } from '../../../services/releases/contract/index.ts';
import { about, phoneAppsHandler, userId } from '../shared/index.ts';

const computerStatus = ({ state, connect }: Computer): Status => {
  if (state === 'Stopped') return { _tag: 'Stopped' };
  return (
    connect?.status ?? {
      _tag: 'Offline',
      why: 'Connect starts on it within a minute',
    }
  );
};

const appInfo = ({ id, name, icon, description }: ReleasedApp) => ({
  id,
  name,
  icon,
  description,
});

const refused = ({ message }: { readonly message: string }) =>
  new Refused({ why: message });

const onRelease = (user: string) =>
  Effect.flatMap(Releases, ({ current }) => current(user)).pipe(
    Effect.filterOrFail(
      (release) => release !== null,
      () => new Refused({ why: 'Connect a Computer first.' }),
    ),
  );

const handlers = CloudServerForConnectUiAnswers.toLayer({
  About: () => Effect.succeed({ ...about, ...PROVIDED }),
  Computers: () =>
    Effect.gen(function* () {
      const computers = yield* (yield* Computers).list(yield* userId);
      return computers.map((computer) => ({
        computerId: computer.computerId,
        name: computer.name,
        status: computerStatus(computer),
        connect: computer.connect?.server ?? null,
        problem: computer.launcher.problem,
        lastHeardAt: computer.lastHeardAt,
        apps: computer.apps,
      }));
    }),
  Apps: () =>
    Effect.gen(function* () {
      const user = yield* userId;
      const releases = yield* Releases;
      const { apps } = yield* onRelease(user);
      const newer = yield* releases.newer(user);
      return {
        now: apps.map((app) => ({
          ...appInfo(app),
          server: app.server,
          ui: releases.download(app.ui),
        })),
        afterUpdate: (newer?.apps ?? [])
          .filter(({ id }) => !apps.some((app) => app.id === id))
          .map(appInfo),
      };
    }),
  News: () =>
    Effect.gen(function* () {
      const user = yield* userId;
      const current = yield* onRelease(user);
      const newer = yield* (yield* Releases).newer(user);
      if (newer === null) return { update: null };
      const apps = (yield* (yield* Computers).list(user)).flatMap(
        (computer) => computer.apps,
      );
      return {
        update: changesBetween(
          current,
          newer,
          apps.map(({ id }) => id),
          apps.filter(({ state }) => state === 'Running').map(({ id }) => id),
        ),
      };
    }),
  Update: () =>
    Effect.gen(function* () {
      yield* (yield* Releases).update(yield* userId);
    }),
  AddApp: ({ computerId, app }) =>
    Effect.gen(function* () {
      const user = yield* userId;
      const releases = yield* Releases;
      const isIn = (release: { readonly apps: ReadonlyArray<ReleasedApp> }) =>
        release.apps.some(({ id }) => id === app);
      if (!isIn(yield* onRelease(user))) {
        const newer = yield* releases.newer(user);
        return yield* new Refused({
          why:
            newer !== null && isIn(newer)
              ? 'Update to add this App.'
              : `There is no App called ${app}.`,
        });
      }
      yield* (yield* Computers)
        .addApp({ userId: user, computerId, app })
        .pipe(Effect.mapError(refused));
    }),
  SetApp: ({ computerId, app, state }) =>
    Effect.gen(function* () {
      yield* (yield* Computers)
        .setApp({ userId: yield* userId, computerId, app, state })
        .pipe(Effect.mapError(refused));
    }),
  RemoveApp: ({ computerId, app }) =>
    Effect.gen(function* () {
      yield* (yield* Computers)
        .removeApp({ userId: yield* userId, computerId, app })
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

export const handlersForConnectUi = (
  guard: RpcGuard,
  services: Layer.Layer<Computers | Releases>,
) => ({
  path: PATH,
  answer: phoneAppsHandler(
    server(
      CloudServerForConnectUiAnswers,
      Layer.merge(Layer.provide(handlers, services), guard),
    ),
  ),
});
