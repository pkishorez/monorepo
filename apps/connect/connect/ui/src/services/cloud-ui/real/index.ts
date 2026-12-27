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
      connectServer: asked['Release.Get']().pipe(
        Effect.map(({ serverSha256 }) => serverSha256),
        Effect.mapError(failed),
      ),
      askCloud: (body) =>
        asked['Cloud.Ask']({ body }).pipe(
          Effect.map((answer) => answer.body),
          Effect.mapError(failed),
        ),
      accounts: Stream.mapError(asked['Accounts.Watch'](), failed),
      addAccount: Effect.mapError(asked['Accounts.Add'](), failed),
      switchAccount: (id) =>
        Effect.mapError(asked['Accounts.SwitchTo']({ id }), failed),
      signOut: Effect.mapError(asked['Accounts.SignOut'](), failed),
      signOutAll: Effect.mapError(asked['Accounts.SignOutAll'](), failed),
      checkRelease: Effect.mapError(asked['Release.Check'](), failed),
    })),
  ).pipe(Layer.provide(client(CloudUiForConnectUi, port)));
