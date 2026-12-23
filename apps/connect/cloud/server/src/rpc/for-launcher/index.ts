import { Effect, Layer } from 'effect';
import type { RpcGuard } from '@kestack/auth-toolkit/server';
import {
  CloudServerForLauncher,
  PATH,
  Refused,
  VERSION,
} from '@kestack/connect-contracts/cloud-server/for-launcher';
import { server } from '@kestack/rpc-toolkit/rpc/http';
import { about } from '../../about.ts';
import { checkIn, signedInComputer } from '../../services/users/index.ts';
import type { UsersNeed } from '../../services/users/index.ts';

const NOT_A_COMPUTER = new Refused({
  why: 'Only a computer that signed in may check in',
});

const handlers = CloudServerForLauncher.toLayer({
  About: () => Effect.succeed({ ...about, version: VERSION }),
  CheckIn: (said) =>
    Effect.gen(function* () {
      const asking = yield* signedInComputer;
      if (asking === null) return yield* NOT_A_COMPUTER;
      return yield* checkIn(asking.userId, asking.signInId, said);
    }),
});

export const handlersForLauncher = (
  guard: RpcGuard,
  services: Layer.Layer<UsersNeed>,
) => ({
  path: PATH,
  answer: server(
    CloudServerForLauncher,
    Layer.merge(Layer.provide(handlers, services), guard),
  ),
});
