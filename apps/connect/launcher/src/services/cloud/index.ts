import { Effect } from 'effect';
import { RpcClient } from 'effect/rpc';
import {
  CloudForLauncher,
  PATH,
  VERSION,
} from '@kestack/connect-contracts/cloud/for-launcher';
import { checkAbout } from '@kestack/connect-contracts/compatibility';
import { client } from '@kestack/rpc-toolkit/rpc/http';

export const aboutCloud = (url: string) =>
  Effect.scoped(
    Effect.flatMap(RpcClient.make(CloudForLauncher), (answerer) =>
      Effect.map(answerer.About(), checkAbout(VERSION)),
    ),
  ).pipe(Effect.provide(client(CloudForLauncher, { url: `${url}${PATH}` })));
