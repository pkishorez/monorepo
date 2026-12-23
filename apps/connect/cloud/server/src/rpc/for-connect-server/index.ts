import { Effect, Layer } from 'effect';
import type { RpcGuard } from '@kestack/auth-toolkit/server';
import {
  CloudServerForConnectServer,
  PATH,
  Refused,
  VERSION,
} from '@kestack/connect-contracts/cloud-server/for-connect-server';
import { server } from '@kestack/rpc-toolkit/rpc/http';
import { about } from '../../about.ts';
import {
  listWantedApps,
  signedInComputer,
  updateComputer,
} from '../../services/users/index.ts';
import type { UsersNeed } from '../../services/users/index.ts';

const NOT_A_COMPUTER = new Refused({
  why: 'Only a computer that signed in may say how it is',
});

const handlers = CloudServerForConnectServer.toLayer({
  About: () => Effect.succeed({ ...about, version: VERSION }),
  UpdateComputer: (said) =>
    Effect.gen(function* () {
      const asking = yield* signedInComputer;
      if (asking === null) return yield* NOT_A_COMPUTER;
      yield* updateComputer(asking.userId, asking.signInId, said);
    }).pipe(
      Effect.catchTag('ComputerStopped', ({ message }) =>
        Effect.fail(new Refused({ why: message })),
      ),
    ),
  WantedApps: ({ computerId }) =>
    Effect.gen(function* () {
      const asking = yield* signedInComputer;
      if (asking === null) return yield* NOT_A_COMPUTER;
      return yield* listWantedApps(asking.userId, asking.signInId, computerId);
    }).pipe(
      Effect.catchTags({
        ComputerStopped: ({ message }) =>
          Effect.fail(new Refused({ why: message })),
        ComputerUnknown: ({ message }) =>
          Effect.fail(new Refused({ why: message })),
      }),
    ),
});

export const handlersForConnectServer = (
  guard: RpcGuard,
  services: Layer.Layer<UsersNeed>,
) => ({
  path: PATH,
  answer: server(
    CloudServerForConnectServer,
    Layer.merge(Layer.provide(handlers, services), guard),
  ),
});
