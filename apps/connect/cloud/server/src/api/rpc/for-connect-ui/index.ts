import { Effect, Layer } from 'effect';
import type { GuardService } from '@kestack/auth-toolkit/server';
import { serve } from '@kestack/auth-toolkit/server/rpc/http';
import {
  CloudServerForConnectUiAnswers,
  PATH,
  PROVIDED,
} from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import type { Computers } from '../../../services/computers/contract/index.ts';
import type { Favourites } from '../../../services/favourites/contract/index.ts';
import type { Releases } from '../../../services/releases/contract/index.ts';
import { about } from '../shared/index.ts';
import { appsHandlers } from './apps.ts';
import { computersHandlers } from './computers.ts';
import { favouritesHandlers } from './favourites.ts';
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
  favouritesHandlers,
);

export const handlersForConnectUi = (
  guard: GuardService,
  services: Layer.Layer<Computers | Releases | Favourites>,
) => ({
  path: PATH,
  answer: serve(
    guard,
    CloudServerForConnectUiAnswers,
    Layer.provide(handlers, services),
  ),
});
