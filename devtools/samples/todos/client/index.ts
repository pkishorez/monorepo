import { Context, Effect, Layer, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import { client, connection } from '@kestack/rpc-toolkit/rpc/websocket';
import { LIVE_PATH, TodosRpcs } from '../contract/index.ts';

const connected = Effect.gen(function* () {
  const { About, Watch, Add, RemoveAll } = yield* RpcClient.make(TodosRpcs);
  const { connectionStatus, keepSubscribed } = yield* connection;
  const reconnected = connectionStatus.pipe(
    Stream.filter((status) => status === 'connected'),
    Stream.take(1),
    Stream.runDrain,
    Effect.timeout('5 seconds'),
  );
  return {
    about: About(),
    watch: keepSubscribed(() => Watch()),
    add: (title: string) => Effect.andThen(reconnected, Add({ title })),
    removeAll: Effect.andThen(reconnected, RemoveAll()),
  };
});

export class TodosClient extends Context.Service<
  TodosClient,
  Effect.Success<typeof connected>
>()('Samples/TodosClient') {}

export const todosClientLayer = (url: string) =>
  Layer.effect(TodosClient, connected).pipe(
    Layer.provide(client(TodosRpcs, { url: `${url}${LIVE_PATH}` })),
  );

type Refusal =
  | Stream.Error<TodosClient['Service']['watch']>
  | Effect.Error<ReturnType<TodosClient['Service']['add']>>;

export const whyRefused = (error: Refusal) =>
  'reason' in error && typeof error.reason === 'string'
    ? error.reason
    : 'Todos can’t be reached';
