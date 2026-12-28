import { Effect, Layer } from 'effect';
import type { RpcGuard } from '@kestack/auth-toolkit/server';
import {
  CloudServerForConnectUiAnswers,
  PATH,
  PROVIDED,
  Refused,
} from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import type {
  AppOnComputer,
  Status,
} from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import {
  appsFor,
  hasNewConnect,
  restartsOfConnect,
} from '@kestack/connect-releases';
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

const releasedAt = (build: { readonly server: string; readonly ui: string }) =>
  Effect.flatMap(Releases, (releases) => releases.releasedAt(build)).pipe(
    Effect.map((at) => (at === null ? {} : { releasedAt: at })),
  );

const onRelease = (user: string) =>
  Effect.flatMap(Releases, ({ current }) => current(user)).pipe(
    Effect.filterOrFail(
      (release) => release !== null,
      () => new Refused({ why: 'Connect a Computer first.' }),
    ),
  );

const appsAdded = (user: string) =>
  Effect.gen(function* () {
    const computers = yield* (yield* Computers).list(user);
    const apps = computers.flatMap((computer) => computer.apps);
    return {
      added: [...new Set(apps.map(({ id }) => id))],
      running: [
        ...new Set(
          apps.filter(({ state }) => state === 'Running').map(({ id }) => id),
        ),
      ],
    };
  });

const setApp = (
  state: AppOnComputer['state'],
  {
    computerId,
    appId,
  }: { readonly computerId: string; readonly appId: string },
) =>
  Effect.gen(function* () {
    yield* (yield* Computers)
      .setApp({ userId: yield* userId, computerId, app: appId, state })
      .pipe(Effect.mapError(refused));
  });

const handlers = CloudServerForConnectUiAnswers.toLayer({
  About: () => Effect.succeed({ ...about, ...PROVIDED }),
  'Computers.Get': () =>
    Effect.gen(function* () {
      const computers = yield* (yield* Computers).list(yield* userId);
      return {
        computers: computers.map((computer) => ({
          computerId: computer.computerId,
          name: computer.name,
          status: computerStatus(computer),
          serverSha256: computer.connect?.server ?? null,
          problem: computer.launcher.problem,
          lastHeardAt: computer.lastHeardAt,
          apps: computer.apps,
        })),
      };
    }),
  'Apps.Get': () =>
    Effect.gen(function* () {
      const user = yield* userId;
      const releases = yield* Releases;
      const yours = yield* onRelease(user);
      const { added, running } = yield* appsAdded(user);
      const latest = yield* releases.latest;
      const { now, afterUpdate } = appsFor({
        yours,
        latest,
        added: yield* releases.appsOf(user, added),
        running,
      });
      return {
        now: yield* Effect.forEach(
          now,
          ({ update, ...app }) =>
            Effect.map(
              releasedAt(
                update === null
                  ? app
                  : (latest.apps.find(({ id }) => id === app.id) ?? app),
              ),
              (released) => ({
                ...appInfo(app),
                serverSha256: app.server,
                ui: releases.download(app.ui),
                ...(update === null ? {} : { update }),
                ...released,
              }),
            ),
          { concurrency: 'unbounded' },
        ),
        afterUpdate: afterUpdate.map(appInfo),
      };
    }),
  'Release.Get': () =>
    Effect.gen(function* () {
      const user = yield* userId;
      const yours = yield* onRelease(user);
      const releases = yield* Releases;
      const latest = yield* releases.latest;
      if (!hasNewConnect(yours, latest))
        return { update: null, ...(yield* releasedAt(yours.connect)) };
      const { running } = yield* appsAdded(user);
      return {
        update: {
          changed: ['Connect'],
          restarts: restartsOfConnect(
            yours,
            latest,
            yield* releases.appsOf(user, running),
          ),
        },
        ...(yield* releasedAt(latest.connect)),
      };
    }),
  'Release.Update': () =>
    Effect.gen(function* () {
      yield* (yield* Releases).updateConnect(yield* userId);
    }),
  'Apps.Add': ({ computerId, appId }) =>
    Effect.gen(function* () {
      const user = yield* userId;
      yield* onRelease(user);
      const { added } = yield* appsAdded(user);
      if (!added.includes(appId))
        yield* (yield* Releases)
          .pickApp(user, appId)
          .pipe(Effect.mapError(refused));
      yield* (yield* Computers)
        .addApp({ userId: user, computerId, app: appId })
        .pipe(Effect.mapError(refused));
    }),
  'Apps.Update': ({ appId }) =>
    Effect.gen(function* () {
      const user = yield* userId;
      yield* onRelease(user);
      yield* (yield* Releases)
        .updateApp(user, appId)
        .pipe(Effect.mapError(refused));
    }),
  'Apps.Start': (which) => setApp('Running', which),
  'Apps.Stop': (which) => setApp('Stopped', which),
  'Apps.Remove': ({ computerId, appId }) =>
    Effect.gen(function* () {
      yield* (yield* Computers)
        .removeApp({ userId: yield* userId, computerId, app: appId })
        .pipe(Effect.mapError(refused));
    }),
  'Computers.Stop': ({ computerId }) =>
    Effect.gen(function* () {
      yield* (yield* Computers)
        .stop({ userId: yield* userId, computerId })
        .pipe(Effect.mapError(refused));
    }),
  'Computers.Start': ({ computerId }) =>
    Effect.gen(function* () {
      yield* (yield* Computers)
        .start({ userId: yield* userId, computerId })
        .pipe(Effect.mapError(refused));
    }),
  'Computers.Remove': ({ computerId }) =>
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
