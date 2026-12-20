import { Effect, Layer } from 'effect';
import { RpcClient } from 'effect/rpc';
import {
  CloudForConnectUi,
  PATH,
} from '@kestack/connect-contracts/cloud/for-connect-ui';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { Cloud, CloudUnreachable } from '../contract/index.ts';

const PATIENCE = '15 seconds';

const unreachable = (message: string) =>
  Effect.fail(new CloudUnreachable({ message }));

export const cloudLayer = (url: string) =>
  Layer.effect(Cloud)(
    Effect.map(RpcClient.make(CloudForConnectUi), (cloud) => ({
      computers: cloud.Computers().pipe(
        Effect.catchTags({
          Unauthenticated: () => unreachable('You are signed out'),
          AccountChanged: () => unreachable('You signed in as someone else'),
          Forbidden: ({ reason }) => unreachable(reason),
          Unavailable: () => unreachable('Cloud could not check the sign-in'),
          RpcClientError: ({ message }) => unreachable(message),
        }),
        Effect.catchDefect((defect) => unreachable(`${defect}`)),
        Effect.timeoutOrElse({
          duration: PATIENCE,
          orElse: () => unreachable(`Cloud did not answer in ${PATIENCE}`),
        }),
      ),
    })),
  ).pipe(Layer.provide(client(CloudForConnectUi, { url: `${url}${PATH}` })));
