import { Effect, Layer } from 'effect';
import { RpcClient } from 'effect/rpc';
import {
  CloudForConnectUi,
  PATH,
  VERSION,
} from '@kestack/connect-contracts/cloud/for-connect-ui';
import { checkAbout } from '@kestack/connect-contracts/compatibility';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { Cloud, CloudUnreachable } from '../contract/index.ts';

export const cloudLayer = (url: string) =>
  Layer.effect(Cloud)(
    Effect.map(RpcClient.make(CloudForConnectUi), (answerer) => ({
      about: answerer.About().pipe(
        Effect.map(checkAbout(VERSION)),
        Effect.mapError(() => new CloudUnreachable()),
      ),
    })),
  ).pipe(Layer.provide(client(CloudForConnectUi, { url: `${url}${PATH}` })));
