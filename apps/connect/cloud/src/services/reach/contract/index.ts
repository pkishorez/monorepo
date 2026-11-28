import { Context } from 'effect';
import type { Layer } from 'effect';
import type { RpcClient } from 'effect/rpc';

export class Reach extends Context.Service<
  Reach,
  {
    readonly computer: (target: Target) => Layer.Layer<RpcClient.Protocol>;
    readonly plugin: (
      target: Target,
      plugin: string,
      hash: string,
    ) => Layer.Layer<RpcClient.Protocol>;
  }
>()('Connect/service/Reach') {}

export interface Target {
  readonly id: string;
  readonly url: string;
  readonly key: string;
}
