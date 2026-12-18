import { Effect, Layer } from 'effect';
import { RpcClient } from 'effect/rpc';
import { HUB_PATH, HubApi } from '@kestack/connect-cloud-contract/hub';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { SignIn } from '../../sign-in/contract/index.js';
import { Hub } from '../contract/index.js';

const at = (base: string, path: string) => `${base.replace(/\/+$/, '')}${path}`;

export const layer = (options: HubOptions) =>
  Layer.unwrap(
    Effect.map(SignIn, ({ signing }) =>
      Layer.effect(Hub, RpcClient.make(HubApi)).pipe(
        Layer.provide(client(HubApi, { url: at(options.cloud, HUB_PATH) })),
        Layer.provide(signing),
      ),
    ),
  );

export interface HubOptions {
  readonly cloud: string;
}
