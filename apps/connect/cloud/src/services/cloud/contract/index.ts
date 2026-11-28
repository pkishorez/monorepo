import { Context } from 'effect';
import type { RpcClient, RpcClientError } from 'effect/rpc';
import type { VersionGap } from '@kestack/rpc-toolkit/rpc/version-gap';
import type { AppApi } from '../../../server/rpc/app/contract/index.ts';

export class Cloud extends Context.Service<
  Cloud,
  RpcClient.FromGroup<typeof AppApi, RpcClientError.RpcClientError | VersionGap>
>()('Connect/service/Cloud') {}
