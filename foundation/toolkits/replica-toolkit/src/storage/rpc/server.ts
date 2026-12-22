import { Effect, Layer, Queue, Stream } from 'effect';
import { ReplicaStorage, ReplicaStorageError } from '../../contract/index.js';
import type { Table } from '../../contract/index.js';
import { group } from './group.js';
import type { Event } from './group.js';

export const handlers = (storage: Layer.Layer<ReplicaStorage>) =>
  group
    .toLayer(
      Effect.gen(function* () {
        const host = yield* ReplicaStorage;
        const tables = new Map<number, Table>();
        let next = 0;
        const use = <A>(
          handle: number,
          run: (table: Table) => Effect.Effect<A, ReplicaStorageError>,
        ) =>
          Effect.suspend(() => {
            const table = tables.get(handle);
            return table
              ? run(table)
              : Effect.fail(
                  new ReplicaStorageError({ message: 'Table closed' }),
                );
          });
        return group.of({
          'Replica.Info': () => Effect.succeed({ engine: host.engine }),
          'Replica.Open': (spec) =>
            Stream.callback<Event, ReplicaStorageError>((queue) =>
              Effect.gen(function* () {
                const table = yield* host.open(spec);
                const handle = ++next;
                yield* Effect.addFinalizer(() =>
                  Effect.sync(() => tables.delete(handle)),
                );
                tables.set(handle, table);
                yield* Effect.forkScoped(
                  Stream.runForEach(table.changes, (change) =>
                    Queue.offer(queue, { _tag: 'Change', change }),
                  ),
                  { startImmediately: true },
                );
                yield* Queue.offer(queue, {
                  _tag: 'Opened',
                  handle,
                  path: table.path,
                });
                yield* Effect.forkScoped(
                  Effect.andThen(
                    table.removed,
                    Queue.offer(queue, { _tag: 'Removed' }),
                  ),
                );
              }),
            ),
          'Replica.Read': ({ handle, filter }) =>
            use(handle, (t) => t.read(filter)),
          'Replica.Get': ({ handle, id }) =>
            use(handle, (t) => Effect.map(t.get(id), (row) => row ?? null)),
          'Replica.Meta': ({ handle, key }) =>
            use(handle, (t) =>
              Effect.map(t.meta(key), (value) =>
                value === undefined ? {} : { value },
              ),
            ),
          'Replica.Write': ({ handle, change }) =>
            use(handle, (t) => t.write(change)),
          'Replica.List': ({ under }) => host.list(under),
          'Replica.Remove': ({ under }) => host.remove(under),
          'Replica.Lock': ({ name }) =>
            Stream.callback<'Waiting' | 'Held'>((queue) =>
              Effect.forkScoped(
                host.lock(
                  name,
                  Effect.andThen(Queue.offer(queue, 'Held'), Effect.never),
                  Effect.asVoid(Queue.offer(queue, 'Waiting')),
                ),
              ),
            ),
          'Replica.Send': ({ topic, message }) =>
            host.broadcast.send(topic, message),
          'Replica.Listen': ({ topic }) => host.broadcast.listen(topic),
        });
      }),
    )
    .pipe(Layer.provide(storage));
