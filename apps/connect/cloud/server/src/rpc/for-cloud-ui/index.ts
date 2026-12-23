import { Effect, Layer } from 'effect';
import { Authz } from '@kestack/auth-toolkit';
import type { RpcGuard } from '@kestack/auth-toolkit/server';
import {
  CloudServerForCloudUi,
  PATH,
  Refused,
  VERSION,
} from '@kestack/connect-contracts/cloud-server/for-cloud-ui';
import type {
  Computer,
  Status,
} from '@kestack/connect-contracts/cloud-server/for-cloud-ui';
import { server } from '@kestack/rpc-toolkit/rpc/http';
import { about } from '../../about.ts';
import {
  choose,
  listComputers,
  readCatalog,
  readChosen,
} from '../../services/users/index.ts';
import type { ComputerRecord, UsersNeed } from '../../services/users/index.ts';

const computerStatus = ({ connect, stop }: ComputerRecord): Status => {
  if (stop !== null) return { _tag: 'Offline', why: 'It was stopped' };
  if (connect === null)
    return { _tag: 'Offline', why: 'Connect has not started on it yet' };
  return connect.status;
};

const seen = (computer: ComputerRecord): Computer => ({
  computerId: computer.computerId,
  name: computer.connect?.name ?? computer.computerId,
  status: computerStatus(computer),
});

const handlers = CloudServerForCloudUi.toLayer({
  About: () => Effect.succeed({ ...about, version: VERSION }),
  Computers: () =>
    Effect.gen(function* () {
      const { user } = yield* Authz.User;
      return (yield* listComputers(user.id)).map(seen);
    }),
  Catalog: () => readCatalog,
  Chosen: () => Effect.flatMap(Authz.User, ({ user }) => readChosen(user.id)),
  Choose: (chosen) =>
    Effect.flatMap(Authz.User, ({ user }) => choose(user.id, chosen)).pipe(
      Effect.catchTag('NotChoosable', ({ why }) =>
        Effect.fail(new Refused({ why })),
      ),
    ),
});

export const handlersForCloudUi = (
  guard: RpcGuard,
  services: Layer.Layer<UsersNeed>,
) => ({
  path: PATH,
  answer: server(
    CloudServerForCloudUi,
    Layer.merge(Layer.provide(handlers, services), guard),
  ),
});
