import { Context, Effect, Layer } from 'effect';
import { RpcClient } from 'effect/rpc';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { HelloRpcs } from './calls.ts';

const url = import.meta.env.VITE_HELLO_RPC_URL;

const make = Effect.map(RpcClient.make(HelloRpcs), (client) => ({
  public: client.Public(),
  authenticated: client.Authenticated(),
  authorized: client.Authorized(),
}));

export class HelloRpc extends Context.Service<
  HelloRpc,
  Effect.Success<typeof make>
>()('kabuki-start/HelloRpc') {
  static readonly url = url;
  static readonly layer = Layer.effect(HelloRpc, make).pipe(
    Layer.provide(client(HelloRpcs, { url })),
  );
}
