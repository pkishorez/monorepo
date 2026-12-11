import { Effect, Layer, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import type {
  ActionsOf,
  AnyAction,
  AnyDefinition,
  ComputerClient,
} from '../shared/index.js';
import { Transport } from './shared/index.js';

export interface Client<D extends AnyDefinition> {
  readonly on: (computer: string) => ComputerClient<ActionsOf<D>, Transport>;
}

const rpcOn = (definition: AnyDefinition, computer: string) =>
  Effect.gen(function* () {
    const transport = yield* Transport;
    const protocol = yield* Layer.build(transport.protocol(computer));
    return (yield* RpcClient.make(definition.rpc).pipe(
      Effect.provideContext(protocol),
    )) as unknown as Record<
      string,
      (
        input: unknown,
      ) => Effect.Effect<unknown, unknown> | Stream.Stream<unknown, unknown>
    >;
  });

const callOn =
  (definition: AnyDefinition, computer: string, action: AnyAction) =>
  (input?: unknown) =>
    action._tag === 'Stream'
      ? Stream.unwrap(
          Effect.map(
            rpcOn(definition, computer),
            (rpc) =>
              rpc[action.name]!(input) as Stream.Stream<unknown, unknown>,
          ),
        )
      : Effect.scoped(
          Effect.flatMap(
            rpcOn(definition, computer),
            (rpc) =>
              rpc[action.name]!(input) as Effect.Effect<unknown, unknown>,
          ),
        );

const on = (definition: AnyDefinition, computer: string) =>
  Object.fromEntries(
    (definition.actions as ReadonlyArray<AnyAction>)
      .filter((action) => action.for !== 'mcp')
      .map((action) => [action.name, callOn(definition, computer, action)]),
  );

export const client = <D extends AnyDefinition>(definition: D): Client<D> => ({
  on: (computer) =>
    on(definition, computer) as unknown as ComputerClient<
      ActionsOf<D>,
      Transport
    >,
});
