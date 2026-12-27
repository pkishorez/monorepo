import { Effect, Layer } from 'effect';
import type { Stream } from 'effect';
import {
  CloudUiForConnectUiAnswers,
  PROVIDED,
  Refused,
} from '@kestack/connect-contracts/cloud-ui/for-connect-ui';
import type {
  AccountAsk,
  Accounts,
} from '@kestack/connect-contracts/cloud-ui/for-connect-ui';
import { server } from '@kestack/rpc-toolkit/rpc/message-port';
import { about } from '../../about.ts';
import { Cloud } from '../../services/cloud/contract/index.ts';

const handlersForConnectUi = <R>(host: ConnectUiHost<R>) => {
  const answers = CloudUiForConnectUiAnswers;
  return Layer.mergeAll(
    answers.toLayerHandler('About', () =>
      Effect.succeed({ ...about, ...PROVIDED }),
    ),
    answers.toLayerHandler('GetSetup', () =>
      Effect.succeed({ connectServer: host.connectServer }),
    ),
    answers.toLayerHandler('AskCloud', ({ body }) =>
      Effect.flatMap(Cloud, (cloud) => cloud.askForConnectUi(body)).pipe(
        Effect.mapError(({ message }) => new Refused({ why: message })),
      ),
    ),
    answers.toLayerHandler('Accounts', () => host.accounts),
    answers.toLayerHandler('ChangeAccounts', ({ ask }) =>
      host.changeAccounts(ask),
    ),
    answers.toLayerHandler('CheckRelease', () => host.checkRelease),
  );
};

export const serveConnectUi = <R>(host: ConnectUiHost<R>, port: MessagePort) =>
  Layer.build(
    server(CloudUiForConnectUiAnswers, port).pipe(
      Layer.provide(handlersForConnectUi(host)),
    ),
  );

export interface ConnectUiHost<R> {
  readonly connectServer: string;
  readonly accounts: Stream.Stream<Accounts>;
  readonly changeAccounts: (ask: AccountAsk) => Effect.Effect<void>;
  readonly checkRelease: Effect.Effect<void, never, R>;
}
