import { Effect, Layer, Redacted } from 'effect';
import { RpcClient } from 'effect/rpc';
import {
  CloudForConnectServer,
  PATH,
  VERSION,
} from '@kestack/connect-contracts/cloud/for-connect-server';
import { checkAbout } from '@kestack/connect-contracts/compatibility';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { Cloud, CloudUnreachable } from '../contract/index.ts';

export const cloudLayer = ({
  url,
  token,
}: {
  readonly url: string;
  readonly token: Redacted.Redacted | null;
}) =>
  Layer.effect(Cloud)(
    Effect.map(RpcClient.make(CloudForConnectServer), (answerer) => ({
      about: answerer.About().pipe(
        Effect.map(checkAbout(VERSION)),
        Effect.mapError(() => new CloudUnreachable()),
      ),
    })),
  ).pipe(
    Layer.provide(
      client(CloudForConnectServer, {
        url: `${url}${PATH}`,
        headers:
          token === null
            ? {}
            : { authorization: `Bearer ${Redacted.value(token)}` },
      }),
    ),
  );
