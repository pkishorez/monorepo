import 'fake-indexeddb/auto';
import { Context, Effect, Exit, Fiber, Layer, Option } from 'effect';
import { RpcClient } from 'effect/rpc';
import { describe, expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { ReplicaStorage } from '@kestack/replica-toolkit';
import { ReplicaRpc } from '@kestack/replica-toolkit/rpc';
import { client, server } from '@kestack/rpc-toolkit/rpc/message-port';
import { AppStorage } from '../contract/index.ts';
import type { Owner } from '../contract/index.ts';
import { appStorage } from '../fake/index.ts';
import { idbAppStorageLayer } from '../real/index.ts';

const overPort = (owner: Owner) =>
  Effect.gen(function* () {
    const { storage } = yield* AppStorage;
    const { port1, port2 } = new MessageChannel();
    yield* Layer.build(
      server(ReplicaRpc.group, port1).pipe(
        Layer.provide(ReplicaRpc.handlers(storage(owner))),
      ),
    );
    const connected = yield* Layer.build(client(ReplicaRpc.group, port2));
    const asked = yield* RpcClient.make(ReplicaRpc.group).pipe(
      Effect.provide(connected),
    );
    const replica = yield* Layer.build(ReplicaRpc.layer(asked));
    return Context.get(replica, ReplicaStorage);
  });

const writes = (owner: Owner, id: string) =>
  Effect.scoped(
    Effect.gen(function* () {
      const kept = yield* overPort(owner);
      const table = yield* kept.open({ path: 'rows', shape: '1', indexes: [] });
      yield* table.write({
        put: [{ id, value: { id } }],
        remove: [],
        meta: {},
      });
    }),
  );

const reads = (owner: Owner) =>
  Effect.scoped(
    Effect.gen(function* () {
      const kept = yield* overPort(owner);
      const listed = yield* kept.list('');
      const table = yield* kept.open({ path: 'rows', shape: '1', indexes: [] });
      const rows = yield* table.read();
      return { listed: listed.length, rows: rows.map(({ id }) => id) };
    }),
  );

const NOTHING = { listed: 0, rows: [] };

const world = FakeWorld.make([appStorage]);

const layers: ReadonlyArray<readonly [string, Layer.Layer<AppStorage>]> = [
  ['real', idbAppStorageLayer],
  ['fake', world.layer],
];

describe.each(layers)('%s', (_, layer) => {
  const run = <A, E>(checks: Effect.Effect<A, E, AppStorage>) =>
    Effect.runPromise(Effect.provide(checks, layer));

  it('never lets one App or account read another’s, over the port an App is given', () =>
    run(
      Effect.gen(function* () {
        yield* writes({ account: 'ada', app: 'todos' }, 'secret');
        for (const owner of [
          { account: 'ada', app: 'notes' },
          { account: 'grace', app: 'todos' },
          { account: 'ada/todos', app: '' },
          { account: '', app: 'ada/todos' },
          { account: 'ada%2Ftodos', app: '' },
        ])
          expect(yield* reads(owner)).toEqual(NOTHING);
        expect((yield* reads({ account: 'ada', app: 'todos' })).rows).toEqual([
          'secret',
        ]);
      }),
    ));

  it('clears one App of one account, and leaves the others', () =>
    run(
      Effect.gen(function* () {
        const { clear } = yield* AppStorage;
        const todos = { account: 'eve', app: 'todos' };
        const notes = { account: 'eve', app: 'notes' };
        yield* writes(todos, 'one');
        yield* writes(notes, 'two');
        yield* clear(todos);
        expect((yield* reads(todos)).rows).toEqual([]);
        expect((yield* reads(notes)).rows).toEqual(['two']);
      }),
    ));
});

describe('fake', () => {
  const press = (control: string) =>
    Effect.orDie(world.control('appStorage', control, {}));
  const cleared = Effect.flatMap(AppStorage, ({ clear }) =>
    clear({ account: 'ada', app: 'todos' }),
  );

  it('holds a deletion back, and refuses one', () =>
    Effect.runPromise(
      Effect.gen(function* () {
        yield* press('HoldClearing');
        const clearing = yield* Effect.forkChild(cleared);
        expect(
          yield* Effect.timeoutOption(Fiber.join(clearing), '30 millis'),
        ).toEqual(Option.none());
        yield* press('LetClearingGo');
        yield* Fiber.join(clearing);
        yield* press('BreakClearing');
        expect(Exit.isFailure(yield* Effect.exit(cleared))).toBe(true);
      }).pipe(Effect.provide(world.layer)),
    ));
});
