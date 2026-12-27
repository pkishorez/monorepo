import { Effect, Layer, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import type { RpcClientError } from 'effect/rpc';
import { CloudUiForConnectUi } from '@kestack/connect-contracts/cloud-ui/for-connect-ui';
import type { Refused } from '@kestack/connect-contracts/cloud-ui/for-connect-ui';
import { client } from '@kestack/rpc-toolkit/rpc/message-port';
import { CloudUi, CloudUiFailed } from '../contract/index.ts';

const failed = (error: Refused | RpcClientError.RpcClientError) =>
  new CloudUiFailed({
    message: error._tag === 'Refused' ? error.why : error.message,
  });

export const cloudUiLayer = (port: MessagePort) =>
  Layer.effect(CloudUi)(
    Effect.map(RpcClient.make(CloudUiForConnectUi), (asked) => ({
      connectServer: asked.GetSetup().pipe(
        Effect.map(({ connectServer }) => connectServer),
        Effect.mapError(failed),
      ),
      askCloud: (body) => Effect.mapError(asked.AskCloud({ body }), failed),
      accounts: Stream.mapError(asked.Accounts(), failed),
      changeAccounts: (ask) =>
        Effect.mapError(asked.ChangeAccounts({ ask }), failed),
      checkRelease: Effect.mapError(asked.CheckRelease(), failed),
    })),
  ).pipe(Layer.provide(client(CloudUiForConnectUi, port)));
