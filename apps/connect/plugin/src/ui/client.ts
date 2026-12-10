import { Effect, Layer, Option, Schedule, Schema, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import type {
  ActionsOf,
  AnyAction,
  AnyDefinition,
  ArgsOf,
  ComputerClient,
  StreamAction,
  StreamsOf,
} from '../shared/index.js';
import { type Computer, Transport } from './transport.js';

export type Everywhere<A> = {
  readonly [
    X in StreamsOf<A> as X extends {
      readonly name: infer N extends string;
    }
      ? N
      : never
  ]: X extends StreamAction<any, infer I, infer O, any>
    ? (
        ...args: ArgsOf<I>
      ) => Stream.Stream<ReadonlyMap<string, O['Type']>, never, Transport>
    : never;
};

export interface Client<D extends AnyDefinition> {
  readonly on: (computer: string) => ComputerClient<ActionsOf<D>, Transport>;
  readonly everywhere: Everywhere<ActionsOf<D>>;
}

const AGAIN = Schedule.spaced('2 seconds');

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

type Seen = ReadonlyMap<string, unknown>;

const everywhereOf =
  (definition: AnyDefinition, action: StreamAction) => (input?: unknown) => {
    const json = Schema.fromJsonString(
      Schema.toCodecJson(action.output),
    ) as unknown as Schema.Codec<unknown, string>;
    const encode = Schema.encodeUnknownEffect(json);
    const decode = Schema.decodeUnknownOption(json);
    const keyOf = (computer: string) =>
      `${definition.name}/${action.name}/${JSON.stringify(input ?? null)}/${computer}`;
    const live = (
      transport: Transport['Service'],
      computer: string,
    ): Stream.Stream<readonly [string, unknown], never, Transport> =>
      (
        callOn(definition, computer, action)(input) as Stream.Stream<
          unknown,
          unknown,
          Transport
        >
      ).pipe(
        Stream.tap((value) =>
          Effect.flatMap(Effect.option(encode(value)), (text) =>
            Option.isSome(text)
              ? transport.kept.write(keyOf(computer), text.value)
              : Effect.void,
          ),
        ),
        Stream.map((value) => [computer, value] as const),
        Stream.retry(AGAIN),
        Stream.catchCause(() => Stream.empty),
      );
    const keptOf = (
      transport: Transport['Service'],
      list: ReadonlyArray<Computer>,
    ) =>
      Effect.map(
        Effect.forEach(list, (computer) =>
          Effect.map(transport.kept.read(keyOf(computer.id)), (text) =>
            text === null
              ? null
              : Option.getOrNull(
                  Option.map(
                    decode(text),
                    (value) => [computer.id, value] as const,
                  ),
                ),
          ),
        ),
        (found): Seen => new Map(found.filter((pair) => pair !== null)),
      );
    return Stream.unwrap(
      Effect.map(Transport, (transport) =>
        transport.session.pipe(
          Stream.map(({ computers }) => computers),
          Stream.switchMap((list) =>
            Stream.unwrap(
              Effect.map(keptOf(transport, list), (start) =>
                Stream.mergeAll(
                  list
                    .filter(({ online }) => online)
                    .map(({ id }) => live(transport, id)),
                  { concurrency: 'unbounded' },
                ).pipe(
                  Stream.scan(
                    (): Seen => start,
                    (seen: Seen, [computer, value]): Seen => {
                      const next = new Map(seen);
                      next.set(computer, value);
                      return next;
                    },
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  };

export const client = <D extends AnyDefinition>(definition: D): Client<D> => ({
  on: (computer) =>
    on(definition, computer) as unknown as ComputerClient<
      ActionsOf<D>,
      Transport
    >,
  everywhere: Object.fromEntries(
    (definition.actions as ReadonlyArray<AnyAction>)
      .filter((action): action is StreamAction => action._tag === 'Stream')
      .map((action) => [action.name, everywhereOf(definition, action)]),
  ) as unknown as Everywhere<ActionsOf<D>>,
});

export const computers: Stream.Stream<
  ReadonlyArray<Computer>,
  never,
  Transport
> = Stream.unwrap(
  Effect.map(Transport, (transport) =>
    transport.session.pipe(Stream.map((session) => session.computers)),
  ),
);
