import type { Effect, Schema, Stream } from 'effect';
import type { RpcClientError } from 'effect/rpc/RpcClientError';
import type { Action, Fields, StreamAction } from './action.js';

export type ArgsOf<I> = [I] extends [Fields]
  ? [input: Schema.Struct<I>['~type.make.in']]
  : [];

export type Call<X, R = never> =
  X extends StreamAction<any, infer I, infer O, infer E>
    ? (
        ...args: ArgsOf<I>
      ) => Stream.Stream<O['Type'], E['Type'] | RpcClientError, R>
    : X extends Action<any, infer I, infer O, infer E, any>
      ? (
          ...args: ArgsOf<I>
        ) => Effect.Effect<O['Type'], E['Type'] | RpcClientError, R>
      : never;

export type ComputerClient<A, R = never> = {
  readonly [
    X in A as X extends { readonly for: 'mcp' }
      ? never
      : X extends { readonly name: infer N extends string }
        ? N
        : never
  ]: Call<X, R>;
};

export type StreamsOf<A> = A extends StreamAction ? A : never;
