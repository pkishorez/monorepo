import { Schema } from 'effect';
import { RpcGroup } from 'effect/rpc';
import type { Rpc } from 'effect/rpc';

export const APP_PATH = '/rpc';

export class Refused extends Schema.TaggedError<Refused>()('Refused', {
  why: Schema.String,
}) {}

export const defineAppContract = <const Rpcs extends ReadonlyArray<Rpc.Any>>(
  ...rpcs: Rpcs
): RpcGroup.RpcGroup<Rpcs[number]> => RpcGroup.make(...rpcs);

export type AppContract<Rpcs extends Rpc.Any = Rpc.Any> =
  RpcGroup.RpcGroup<Rpcs>;
