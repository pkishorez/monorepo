import { Context, Effect, Layer, Stream, SubscriptionRef } from 'effect';
import { RpcClient } from 'effect/rpc';
import type { RpcClientError } from 'effect/rpc';
import { client } from '@kestack/rpc-toolkit/rpc/message-port';
import type { Port } from '@kestack/rpc-toolkit/rpc/message-port';
import { CloudUiForAppUi } from '../connect/index.ts';
import type { AppComputer, ConnectRefused } from '../connect/index.ts';
import { Refused } from '../app-contract/index.ts';

export class CloudUi extends Context.Service<
  CloudUi,
  RpcClient.FromGroup<typeof CloudUiForAppUi, RpcClientError.RpcClientError>
>()('ConnectSdk/ui/CloudUi') {}

export const cloudUiLayer = (port: Port) =>
  Layer.effect(CloudUi, RpcClient.make(CloudUiForAppUi)).pipe(
    Layer.provide(client(CloudUiForAppUi, port)),
  );

export const refused = (
  error: ConnectRefused | RpcClientError.RpcClientError,
): Refused =>
  new Refused({ why: error._tag === 'Refused' ? error.why : error.message });

export const latest = <A, E extends { readonly _tag: string }>(
  told: Stream.Stream<A, E>,
  otherwise: A,
) =>
  Effect.gen(function* () {
    const held = yield* SubscriptionRef.make<{ readonly value: A } | null>(
      null,
    );
    yield* told.pipe(
      Stream.runForEach((value) => SubscriptionRef.set(held, { value })),
      Effect.catch((error) =>
        Effect.andThen(
          Effect.logWarning('Connect ended what it tells this App', error),
          SubscriptionRef.update(held, (now) => now ?? { value: otherwise }),
        ),
      ),
      Effect.forkScoped,
    );
    return SubscriptionRef.changes(held).pipe(
      Stream.filter((now) => now !== null),
      Stream.map(({ value }) => value),
    );
  });

export class ToldComputers extends Context.Service<
  ToldComputers,
  Stream.Stream<ReadonlyArray<AppComputer>>
>()('ConnectSdk/ui/ToldComputers') {}

export const toldComputersLayer = Layer.effect(
  ToldComputers,
  Effect.flatMap(CloudUi, (cloudUi) => latest(cloudUi.Computers(), [])),
);
