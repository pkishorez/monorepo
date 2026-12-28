import { Effect, Layer } from 'effect';
import type { GuardService } from '@kestack/auth-toolkit/server';
import { serve } from '@kestack/auth-toolkit/server/rpc/http';
import {
  CloudServerForCloudUiAnswers,
  PATH,
  PROVIDED,
} from '@kestack/connect-contracts/cloud-server/for-cloud-ui';
import { hasNewConnect } from '@kestack/connect-releases';
import { Releases } from '../../../services/releases/contract/index.ts';
import { about, userId } from '../shared/index.ts';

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
  guard: GuardService,
  services: Layer.Layer<Releases>,
) => ({
  path: PATH,
  answer: serve(
    guard,
    CloudServerForCloudUiAnswers,
    Layer.provide(handlers, services),
  ),
});
