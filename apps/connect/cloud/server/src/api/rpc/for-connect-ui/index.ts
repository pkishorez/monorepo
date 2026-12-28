import { Effect, Layer } from 'effect';
import type { GuardService } from '@kestack/auth-toolkit/server';
import { serve } from '@kestack/auth-toolkit/server/rpc/http';
import {
  CloudServerForConnectUiAnswers,
  PATH,
  PROVIDED,
} from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import type { Computers } from '../../../services/computers/contract/index.ts';
import type { Releases } from '../../../services/releases/contract/index.ts';
import { about } from '../shared/index.ts';
import { appsHandlers } from './apps.ts';
import { computersHandlers } from './computers.ts';
import { localAppsHandlers } from './local-apps.ts';
import { releaseHandlers } from './release.ts';

const handlers = Layer.mergeAll(
  CloudServerForConnectUiAnswers.toLayerHandler('About', () =>
    Effect.succeed({ ...about, ...PROVIDED }),
  ),
  computersHandlers,
  appsHandlers,
  localAppsHandlers,
  releaseHandlers,
);

export const handlersForConnectUi = (
  guard: GuardService,
  services: Layer.Layer<Computers | Releases>,
) => ({
  path: PATH,
  answer: serve(
    guard,
    CloudServerForConnectUiAnswers,
    Layer.provide(handlers, services),
  ),
});
