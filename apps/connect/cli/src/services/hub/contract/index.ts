import { Context } from 'effect';
import type { RpcClient, RpcClientError } from 'effect/rpc';
import type { HubApi } from '@kestack/connect-cloud-contract/hub';

export class Hub extends Context.Service<
  Hub,
  RpcClient.FromGroup<typeof HubApi, RpcClientError.RpcClientError>
>()('Cli/service/Hub') {}
