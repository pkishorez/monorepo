import { Context, Layer } from 'effect';
import type { RpcClient } from 'effect/rpc';
import { type RpcClientError } from 'effect/rpc';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import {
  versionedClient,
  type VersionGap,
} from '@kestack/rpc-toolkit/rpc/version-gap';
import { HUB_PATH, HubApi } from '@kestack/connect-cloud-contract/hub';

const at = (base: string, path: string) => `${base.replace(/\/+$/, '')}${path}`;

export class CloudClient extends Context.Service<
  CloudClient,
  RpcClient.FromGroup<typeof HubApi, RpcClientError.RpcClientError | VersionGap>
>()('@kestack/connect-hub/CloudClient') {
  static readonly layer = (cloud: string) =>
    Layer.effect(CloudClient, versionedClient(HubApi)).pipe(
      Layer.provide(client(HubApi, { url: at(cloud, HUB_PATH) })),
    );
}
