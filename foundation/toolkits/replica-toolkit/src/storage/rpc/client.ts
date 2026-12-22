import { Deferred, Effect, Layer, Option, PubSub, Stream } from 'effect';
import { ReplicaStorage, ReplicaStorageError } from '../../contract/index.js';
import type {
  Lock,
  Table,
  TableChange,
  TableSpec,
} from '../../contract/index.js';
import type { Client } from './group.js';

const failure = (cause: { readonly message: string }) =>
  new ReplicaStorageError({ message: cause.message });

const openTable = (client: Client, spec: TableSpec) =>
  Effect.gen(function* () {
    const ready = yield* Deferred.make<Table, ReplicaStorageError>();
    const removed = yield* Deferred.make<void>();
    const changes = yield* Effect.acquireRelease(
      PubSub.unbounded<TableChange>(),
      PubSub.shutdown,
    );
    const events = client['Replica.Open'](spec).pipe(
      Stream.runForEach((event) =>
        Effect.gen(function* () {
          if (event._tag === 'Removed')
            return yield* Deferred.succeed(removed, undefined);
          if (event._tag === 'Change')
            return yield* PubSub.publish(changes, event.change);
          const { handle, path } = event;
          return yield* Deferred.succeed(ready, {
            path,
            changes: Stream.fromPubSub(changes),
            removed: Deferred.await(removed),
            read: (filter) =>
              client['Replica.Read'](
                filter ? { handle, filter } : { handle },
              ).pipe(Effect.mapError(failure)),
            get: (id) =>
              client['Replica.Get']({ handle, id }).pipe(
                Effect.map((row) => row ?? undefined),
                Effect.mapError(failure),
              ),
            meta: (key) =>
              client['Replica.Meta']({ handle, key }).pipe(
                Effect.map((reply) => reply.value),
                Effect.mapError(failure),
              ),
            write: (change) =>
              client['Replica.Write']({ handle, change }).pipe(
                Effect.mapError(failure),
              ),
          });
        }),
      ),
      Effect.mapError(failure),
      Effect.onExit((exit) =>
        Effect.gen(function* () {
          if (exit._tag === 'Failure')
            yield* Deferred.failCause(ready, exit.cause);
          else
            yield* Deferred.fail(
              ready,
              new ReplicaStorageError({ message: 'Table closed' }),
            );
          yield* Deferred.succeed(removed, undefined);
        }),
      ),
      Effect.ignore,
    );
    yield* Effect.forkScoped(events);
    return yield* Deferred.await(ready);
  });

const lockFor =
  (client: Client): Lock =>
  (name, effect, waiting) =>
    client['Replica.Lock']({ name }).pipe(
      Stream.orDie,
      Stream.tap((state) =>
        state === 'Waiting' ? (waiting ?? Effect.void) : Effect.void,
      ),
      Stream.filter((state) => state === 'Held'),
      Stream.mapEffect(() => effect),
      Stream.runHead,
      Effect.map(Option.getOrThrow),
    );

export const layer = (client: Client) =>
  Layer.effect(
    ReplicaStorage,
    Effect.gen(function* () {
      const info = yield* Effect.orDie(client['Replica.Info']());
      const memo = new Map<string, unknown>();
      return ReplicaStorage.of({
        ...info,
        prefix: 'rpc',
        open: (spec) => openTable(client, spec),
        list: (under) =>
          client['Replica.List']({ under }).pipe(Effect.mapError(failure)),
        remove: (under) =>
          client['Replica.Remove']({ under }).pipe(Effect.mapError(failure)),
        lock: lockFor(client),
        broadcast: {
          send: (topic, message) =>
            Effect.orDie(client['Replica.Send']({ topic, message })),
          listen: (topic) => Stream.orDie(client['Replica.Listen']({ topic })),
        },
        local: <A>(key: string, make: () => A): A => {
          if (!memo.has(key)) memo.set(key, make());
          return memo.get(key) as A;
        },
      });
    }),
  );
