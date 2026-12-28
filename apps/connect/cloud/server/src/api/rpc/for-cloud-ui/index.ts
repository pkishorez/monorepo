import { Effect, Layer } from 'effect';
import type { RpcGuard } from '@kestack/auth-toolkit/server';
import {
  CloudServerForCloudUiAnswers,
  PATH,
  PROVIDED,
} from '@kestack/connect-contracts/cloud-server/for-cloud-ui';
import { hasNewConnect } from '@kestack/connect-releases';
import { server } from '@kestack/rpc-toolkit/rpc/http';
import { Releases } from '../../../services/releases/contract/index.ts';
import { about, phoneAppsHandler, userId } from '../shared/index.ts';

const handlers = CloudServerForCloudUiAnswers.toLayer({
  About: () => Effect.succeed({ ...about, ...PROVIDED }),
  'Release.Get': () =>
    Effect.gen(function* () {
      const user = yield* userId;
      const releases = yield* Releases;
      const current = yield* releases.current(user);
      return {
        connect: current && {
          serverSha256: current.connect.server,
          ui: releases.download(current.connect.ui),
        },
        hasUpdate:
          current !== null && hasNewConnect(current, yield* releases.latest),
      };
    }),
  'Release.Update': () =>
    Effect.gen(function* () {
      yield* (yield* Releases).updateConnect(yield* userId);
    }),
});

export const handlersForCloudUi = (
  guard: RpcGuard,
  services: Layer.Layer<Releases>,
) => ({
  path: PATH,
  answer: phoneAppsHandler(
    server(
      CloudServerForCloudUiAnswers,
      Layer.merge(Layer.provide(handlers, services), guard),
    ),
  ),
});
