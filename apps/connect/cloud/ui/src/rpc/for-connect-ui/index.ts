import { Effect, Layer } from 'effect';
import type { Stream } from 'effect';
import {
  CloudUiForConnectUiAnswers,
  PROVIDED,
  Refused,
} from '@kestack/connect-contracts/cloud-ui/for-connect-ui';
import type { Accounts } from '@kestack/connect-contracts/cloud-ui/for-connect-ui';
import { server } from '@kestack/rpc-toolkit/rpc/message-port';
import { about } from '../../about.ts';
import { Cloud } from '../../services/cloud/contract/index.ts';

const handlersForConnectUi = <R>(host: ConnectUiHost<R>) => {
  const answers = CloudUiForConnectUiAnswers;
  return Layer.mergeAll(
    answers.toLayerHandler('About', () =>
      Effect.succeed({ ...about, ...PROVIDED }),
    ),
    answers.toLayerHandler('Release.Get', () =>
      Effect.succeed({ serverSha256: host.serverSha256 }),
    ),
    answers.toLayerHandler('Cloud.Ask', ({ body }) =>
      Effect.flatMap(Cloud, (cloud) => cloud.askForConnectUi(body)).pipe(
        Effect.map((answer) => ({ body: answer })),
        Effect.mapError(({ message }) => new Refused({ why: message })),
      ),
    ),
    answers.toLayerHandler('Accounts.Watch', () => host.accounts),
    answers.toLayerHandler('Accounts.Add', () => host.addAccount),
    answers.toLayerHandler('Accounts.SwitchTo', ({ id }) =>
      host.switchAccount(id),
    ),
    answers.toLayerHandler('Accounts.SignOut', () => host.signOut),
    answers.toLayerHandler('Accounts.SignOutAll', () => host.signOutAll),
    answers.toLayerHandler('Release.Check', () => host.checkRelease),
  );
};

export const serveConnectUi = <R>(host: ConnectUiHost<R>, port: MessagePort) =>
  Layer.build(
    server(CloudUiForConnectUiAnswers, port).pipe(
      Layer.provide(handlersForConnectUi(host)),
    ),
  );

export interface ConnectUiHost<R> {
  readonly serverSha256: string;
  readonly accounts: Stream.Stream<Accounts>;
  readonly addAccount: Effect.Effect<void>;
  readonly switchAccount: (id: string) => Effect.Effect<void>;
  readonly signOut: Effect.Effect<void>;
  readonly signOutAll: Effect.Effect<void>;
  readonly checkRelease: Effect.Effect<void, never, R>;
}
