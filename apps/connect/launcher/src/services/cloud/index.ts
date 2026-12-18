import { Effect } from 'effect';
import { RpcClient } from 'effect/rpc';
import {
  CloudForLauncher,
  PATH,
} from '@kestack/connect-contracts/cloud/for-launcher';
import { client } from '@kestack/rpc-toolkit/rpc/http';

export const aboutCloud = (url: string) =>
  Effect.scoped(
    Effect.flatMap(RpcClient.make(CloudForLauncher), (answerer) =>
      answerer.About(),
    ),
  ).pipe(Effect.provide(client(CloudForLauncher, { url: `${url}${PATH}` })));
