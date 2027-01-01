import 'fake-indexeddb/auto';
import { Effect, Layer, Option, Stream } from 'effect';
import { expect, it } from 'vitest';
import { DEVICE } from '@kestack/connect-contracts/cloud-ui/for-connect-ui';
import { FakeWorld } from '@kestack/kabuki/fake';
import { Downloads } from '@kestack/plugin-downloads';
import { downloads } from '@kestack/plugin-downloads/fake';
import { Voice } from '@kestack/plugin-voice';
import { voice } from '@kestack/plugin-voice/fake';
import { ReplicaStorage } from '@kestack/replica-toolkit';
import { ReplicaIdb } from '@kestack/replica-toolkit/idb';
import { forgetConnect } from '../children/actor-connect-screen/effects.ts';
import { keepAccounts } from '../effects.ts';

const deviceStorage = ReplicaIdb.layer({ prefix: DEVICE.storage });

const connectUiKeeps = (paths: ReadonlyArray<string>) =>
  Effect.scoped(
    Effect.gen(function* () {
      const storage = yield* ReplicaStorage;
      for (const path of paths) {
        const table = yield* storage.open({ path, shape: '1', indexes: [] });
        yield* table.write({
          put: [{ id: 'one', value: {} }],
          remove: [],
          meta: {},
        });
      }
    }),
  ).pipe(Effect.provide(deviceStorage));

const databases = Effect.promise(() => indexedDB.databases()).pipe(
  Effect.map((all) =>
    all.flatMap(({ name }) => (name?.includes('account/') ? [name] : [])),
  ),
);

const keptFiles = Effect.flatMap(Downloads, ({ list }) =>
  Effect.map(Stream.runHead(list), (all) =>
    Option.getOrThrow(all).map(({ id }) => id),
  ),
);

const file = (id: string) => ({ id, url: 'https://cloud.test/one' });

const world = FakeWorld.make([downloads, voice]);

const run = <A, E>(
  checks: Effect.Effect<A, E, Downloads | ReplicaStorage | Voice>,
) =>
  Effect.runPromise(
    Effect.provide(checks, Layer.merge(world.layer, deviceStorage)),
  );

it('keeps nothing of an account that is not signed in, whoever kept it', () =>
  run(
    Effect.gen(function* () {
      const { start } = yield* Downloads;
      yield* connectUiKeeps([
        'account/ada/computers',
        'account/ada/app/todos/computerId/macbook/todos',
        'account/ada%2Fgrace/computers',
        'account/grace/computers',
        'account/grace/app/todos/computerId/macbook/todos',
      ]);
      yield* start(file('account/ada/connect-ui/one'));
      yield* start(file('account/ada%2Fgrace/connect-ui/one'));
      yield* start(file('account/grace/connect-ui/one'));
      yield* start(file('from-an-older-connect'));
      const { record, notes } = yield* Voice;
      for (const owner of ['ada', 'grace'])
        yield* Effect.scoped(record({ owner }));

      expect(yield* keepAccounts(['grace'])).toBeNull();

      const left = yield* databases;
      expect(left).toHaveLength(2);
      expect(left.every((name) => name.includes('account/grace/'))).toBe(true);
      expect(yield* keptFiles).toEqual(['account/grace/connect-ui/one']);
      expect((yield* notes.list).map(({ owner }) => owner)).toEqual(['grace']);
    }),
  ));

it('forgets what an account that signed out had still to send', () =>
  run(
    Effect.gen(function* () {
      const { open } = yield* ReplicaStorage;
      const queued = yield* open({ path: '$outbox', shape: '1', indexes: [] });
      yield* queued.write({
        put: ['ada', 'ada%2Fgrace', 'grace'].map((account) => ({
          id: account,
          value: { queue: `account/${account}/computer/macbook` },
        })),
        remove: [],
        meta: {},
      });

      yield* keepAccounts(['grace']);

      expect((yield* queued.read()).map(({ id }) => id)).toEqual(['grace']);
    }).pipe(Effect.scoped),
  ));

it('still deletes the rows when the files cannot be deleted, and says so', () =>
  run(
    Effect.gen(function* () {
      const { start } = yield* Downloads;
      yield* connectUiKeeps(['account/eve/computers']);
      yield* start(file('account/eve/connect-ui/one'));
      yield* world.control('downloads', 'BreakRemoving', {});
      expect(yield* keepAccounts([])).toBe('This device did not delete it');
      expect(yield* databases).toEqual([]);
    }),
  ));

it('a reset deletes Connect’s own copies, and nothing of an App or of another account', () =>
  run(
    Effect.gen(function* () {
      const { start } = yield* Downloads;
      const ofApps = [
        'account/ada/wanted-files',
        'account/ada/app/library/positions',
        'account/ada/app/todos/computerId/macbook/todos',
      ];
      const stays = ['account/ada/release', ...ofApps, 'account/eve/computers'];
      yield* keepAccounts([]);
      yield* connectUiKeeps([
        'account/ada/computers',
        'account/ada/apps',
        'account/ada/news',
        ...stays,
      ]);
      const files = ['account/ada/file/film', 'account/eve/connect-ui/one'];
      yield* Effect.forEach(['account/ada/connect-ui/one', ...files], (id) =>
        start(file(id)),
      );

      yield* forgetConnect('ada');

      const { list } = yield* ReplicaStorage;
      expect([...(yield* list('account'))].sort()).toEqual([...stays].sort());
      expect(yield* keptFiles).toEqual(files);
    }),
  ));
