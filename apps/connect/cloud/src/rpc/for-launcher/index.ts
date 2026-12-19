import { Effect, Layer } from 'effect';
import { Authz } from '@kestack/auth-toolkit';
import type { RpcGuard } from '@kestack/auth-toolkit/server';
import {
  CloudForLauncher,
  PATH,
  Refused,
  VERSION,
} from '@kestack/connect-contracts/cloud/for-launcher';
import { server } from '@kestack/rpc-toolkit/rpc/http';
import { about } from '../../about.ts';
import {
  expectedVersions,
  reportComputer,
} from '../../services/users/index.ts';
import type { UsersNeed } from '../../services/users/index.ts';

const handlers = CloudForLauncher.toLayer({
  About: () => Effect.succeed({ ...about, version: VERSION }),
  GetExpectedVersions: () =>
    Effect.flatMap(Authz.User, ({ user }) => expectedVersions(user.id)),
  ReportComputer: ({ id, name, launcherVersion, connect }) =>
    Effect.flatMap(Authz.User, ({ user }) =>
      reportComputer(user.id, {
        computerId: id,
        name,
        launcherVersion,
        connectVersion: connect.version,
        status: connect.status,
        why: connect.why,
      }),
    ).pipe(
      Effect.catchTag('ComputerRemoved', () =>
        Effect.fail(
          new Refused({ why: 'This computer was removed from Connect' }),
        ),
      ),
    ),
});

export const forLauncher = (
  guard: RpcGuard,
  services: Layer.Layer<UsersNeed>,
) => ({
  path: PATH,
  answer: server(
    CloudForLauncher,
    Layer.merge(Layer.provide(handlers, services), guard),
  ),
});
