import { Context, Layer } from 'effect';
import { RpcClient } from 'effect/rpc';
import { type RpcClientError } from 'effect/rpc';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { HUB_PATH, HubApi } from '@kestack/connect-cloud-contract/hub';

const at = (base: string, path: string) => `${base.replace(/\/+$/, '')}${path}`;

export class CloudClient extends Context.Service<
  CloudClient,
  RpcClient.FromGroup<typeof HubApi, RpcClientError.RpcClientError>
>()('@kestack/connect-hub/CloudClient') {
  static readonly layer = (cloud: string) =>
    Layer.effect(CloudClient, RpcClient.make(HubApi)).pipe(
      Layer.provide(client(HubApi, { url: at(cloud, HUB_PATH) })),
    );
}
