import 'fake-indexeddb/auto';
import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { Replica } from '../../../../index.js';
import { ReplicaIdb } from '../../../../storage/idb.js';
import { eventually, run } from '../../tests/fixtures.js';
import {
  makeMutations,
  makeServer,
  offline,
  openTab,
  statuses,
  todosIn,
} from './fixtures.js';

it('keeps a queue in IndexedDB over a reload, two tabs, and a clear', () =>
  run(
    Effect.gen(function* () {
      const server = makeServer();
      server.answer = () => offline;
      const { Create, Rename } = makeMutations(server);
      const outbox = Replica.outbox([Create, Rename]);
      const storage = ReplicaIdb.layer({ prefix: 'outbox' });
      const first = yield* openTab(storage, outbox);
      yield* first.use(Create.effect.run({ id: 't1', title: 'one' }));
      yield* first.close;

      const one = yield* openTab(storage, outbox);
      const two = yield* openTab(storage, outbox);
      const views = [yield* todosIn(one), yield* todosIn(two)];
      yield* eventually(() => {
        for (const view of views)
          expect(view.toArray).toMatchObject([{ title: 'one' }]);
      });
      const before = server.sent.length;
      server.answer = () => Effect.void;
      yield* two.use(Rename.effect.run({ id: 't1', title: 'two' }));
      yield* eventually(() => {
        for (const view of views)
          expect(view.toArray).toMatchObject([
            { title: 'two', $sync: { status: 'synced' } },
          ]);
      });
      expect(server.sent.slice(before).map(({ key }) => key)).toEqual([
        't1:one',
        't1:two',
      ]);

      server.answer = () => offline;
      yield* one.use(Create.effect.run({ id: 't2', title: 'later' }));
      yield* one.use(Replica.root().effect.clear());
      yield* eventually(() => {
        for (const view of views) expect(view.toArray).toEqual([]);
      });
      expect(yield* statuses(one, [Create, Rename])).toEqual([]);
    }),
  ));
