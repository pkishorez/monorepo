import { Effect, Layer } from 'effect';
import type { RpcGuard } from '@kestack/auth-toolkit/server';
import {
  CloudServerForConnectServer,
  PATH,
  Refused,
  VERSION,
} from '@kestack/connect-contracts/cloud-server/for-connect-server';
import { server } from '@kestack/rpc-toolkit/rpc/http';
import { Computers } from '../../../services/computers/contract/index.ts';
import { Releases } from '../../../services/releases/contract/index.ts';
import { about, signedInComputer } from '../shared/index.ts';

const handlers = CloudServerForConnectServer.toLayer({
  About: () => Effect.succeed({ ...about, version: VERSION }),
  CheckIn: (said) =>
    Effect.gen(function* () {
      const by = yield* signedInComputer;
      if (by === null)
        return yield* new Refused({
          why: 'Only a computer that signed in may check in',
        });
      const { state, apps } = yield* (yield* Computers).connectCheckedIn(
        by,
        said,
      );
      if (state !== 'Running') return { _tag: 'Stop' } as const;
      return {
        _tag: 'Run',
        apps: yield* (yield* Releases).appsFor(by.userId, apps),
      } as const;
    }).pipe(
      Effect.catchTag('ComputerUnknown', ({ message }) =>
        Effect.fail(new Refused({ why: message })),
      ),
    ),
});

export const handlersForConnectServer = (
  guard: RpcGuard,
  services: Layer.Layer<Computers | Releases>,
) => ({
  path: PATH,
  answer: server(
    CloudServerForConnectServer,
    Layer.merge(Layer.provide(handlers, services), guard),
  ),
});
