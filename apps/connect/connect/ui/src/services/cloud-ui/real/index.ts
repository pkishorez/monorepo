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
      release: {
        get: Effect.mapError(asked['Release.Get'](), failed),
        check: Effect.mapError(asked['Release.Check'](), failed),
      },
      ready: Effect.ignore(asked['Screen.Ready']()),
      cloud: {
        ask: (body) =>
          asked['Cloud.Ask']({ body }).pipe(
            Effect.map((answer) => answer.body),
            Effect.mapError(failed),
          ),
      },
      accounts: {
        watch: Stream.mapError(asked['Accounts.Watch'](), failed),
        add: Effect.mapError(asked['Accounts.Add'](), failed),
        switchTo: (id) =>
          Effect.mapError(asked['Accounts.SwitchTo']({ id }), failed),
        signOut: Effect.mapError(asked['Accounts.SignOut'](), failed),
        signOutAll: Effect.mapError(asked['Accounts.SignOutAll'](), failed),
      },
    })),
  ).pipe(Layer.provide(client(CloudUiForConnectUi, port)));
