import { Context } from 'effect';
import type { Layer } from 'effect';
import type { RpcClient } from 'effect/rpc';

export class Reach extends Context.Service<
  Reach,
  {
    readonly computer: (target: Target) => Layer.Layer<RpcClient.Protocol>;
    readonly plugin: (
      target: Target,
      at: InstanceRelease,
    ) => Layer.Layer<RpcClient.Protocol>;
  }
>()('Connect/service/Reach') {}

export interface Target {
  readonly id: string;
  readonly url: string;
  readonly key: string;
}

export interface InstanceRelease {
  readonly plugin: string;
  readonly name: string;
  readonly hash: string;
}
