import { Effect, Schema, Stream } from 'effect';
import { RpcClientDefect, RpcClientError } from 'effect/rpc/RpcClientError';
import type {
  ActionsOf,
  AnyAction,
  AnyDefinition,
  ComputerClient,
} from '@kestack/connect-plugin-contract';
import type { Encoded } from '@kestack/connect-host-contract';
import { type CallError, Transport } from './shared/index.js';

export interface Client<D extends AnyDefinition> {
  readonly on: (computer: string) => ComputerClient<ActionsOf<D>, Transport>;
}

const clientError = (message: string, cause: unknown) =>
  new RpcClientError({ reason: new RpcClientDefect({ message, cause }) });

const json = <S extends Schema.Top>(schema: S) =>
  Schema.toCodecJson(schema) as unknown as Schema.Codec<
    unknown,
    unknown,
    never,
    never
  >;

const codecsOf = (action: AnyAction) => {
  const input =
    action.input === undefined
      ? null
      : json(Schema.Struct(action.input as Schema.Struct.Fields));
  const output = json(action.output);
  const error = json(action.error);
  return {
    encode: (
      given: unknown,
    ): Effect.Effect<Encoded | undefined, RpcClientError> =>
      input === null
        ? Effect.succeed(undefined)
        : Schema.encodeUnknownEffect(input)(given).pipe(
            Effect.map((encoded) => encoded as Encoded),
            Effect.mapError((cause) =>
              clientError(`The input for ${action.name} doesn’t fit it`, cause),
            ),
          ),
    decode: (answer: Encoded): Effect.Effect<unknown, RpcClientError> =>
      Schema.decodeUnknownEffect(output)(answer).pipe(
        Effect.mapError((cause) =>
          clientError(`The answer to ${action.name} doesn’t fit it`, cause),
        ),
      ),
    failed: (failure: CallError): Effect.Effect<never, unknown> =>
      failure._tag === 'HostRefused'
        ? Effect.fail(clientError(failure.why, failure))
        : Schema.decodeUnknownEffect(error)(failure.error).pipe(
            Effect.mapError((cause) =>
              clientError(
                `${action.name} failed in a way it doesn’t say`,
                cause,
              ),
            ),
            Effect.flatMap(Effect.fail),
          ),
  };
};

const callOn = (computer: string, action: AnyAction) => {
  const { encode, decode, failed } = codecsOf(action);
  return (given?: unknown) =>
    action._tag === 'Stream'
      ? Stream.unwrap(
          Effect.gen(function* () {
            const transport = yield* Transport;
            const input = yield* encode(given);
            return transport.stream(computer, action.name, input).pipe(
              Stream.catch((failure) => Stream.fromEffect(failed(failure))),
              Stream.mapEffect(decode),
            );
          }),
        )
      : Effect.gen(function* () {
          const transport = yield* Transport;
          const input = yield* encode(given);
          const answer = yield* transport
            .call(computer, action.name, input)
            .pipe(Effect.catch(failed));
          return yield* decode(answer);
        });
};

const on = (definition: AnyDefinition, computer: string) =>
  Object.fromEntries(
    (definition.actions as ReadonlyArray<AnyAction>)
      .filter((action) => action.for !== 'mcp')
      .map((action) => [action.name, callOn(computer, action)]),
  );

export const client = <D extends AnyDefinition>(definition: D): Client<D> => ({
  on: (computer) =>
    on(definition, computer) as unknown as ComputerClient<
      ActionsOf<D>,
      Transport
    >,
});
