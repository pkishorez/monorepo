import { Effect, Layer, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { ReplicaStorage } from '../../../contract/index.js';
import { Replica } from '../../../index.js';
import { Sync } from '../index.js';
import {
  AccountGroup,
  ComputerGroup,
  eq,
  eventually,
  live,
  memory,
  run,
} from './fixtures.js';
import { mount } from './fixtures.js';

const Account = Schema.Struct({ id: Schema.String, name: Schema.String });

const Accounts = Replica.collection('accounts', { schema: Account, id: 'id' });

const Todo = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  done: Schema.Boolean,
});

describe('a Collection', () => {
  it('writes local rows, reads them with $sync, and Replica.value strips the $ fields', () =>
    run(
      Effect.gen(function* () {
        const context = yield* Layer.build(
          Accounts.layer.pipe(Layer.provideMerge(memory())),
        );
        yield* Effect.gen(function* () {
          yield* Accounts.effect.upsert([
            { id: 'a1', name: 'One' },
            { id: 'a2', name: 'Two' },
          ]);
          const accounts = yield* Accounts;
          const view = yield* live<any>(accounts.at());
          yield* eventually(() => expect(view.toArray).toHaveLength(2));
          expect(view.toArray[0]).toMatchObject({
            $sync: { status: 'synced' },
          });
          expect(
            Replica.value(view.toArray.find((row) => row.id === 'a1')),
          ).toEqual({
            id: 'a1',
            name: 'One',
          });
          yield* Accounts.effect.update('a1', (draft) => ({
            ...draft,
            name: 'Uno',
          }));
          yield* Accounts.effect.remove(['a2']);
          yield* eventually(() =>
            expect(view.toArray.map((row) => Replica.value(row))).toEqual([
              { id: 'a1', name: 'Uno' },
            ]),
          );
        }).pipe(Effect.provideContext(context));
      }),
    ));

  it('syncs a snapshot only while read, and keeps rows in a group with its keys', () =>
    run(
      Effect.gen(function* () {
        const server = new Map<string, Array<typeof Todo.Type>>([
          ['mac', [{ id: 't1', title: 'Plan', done: false }]],
          ['pc', [{ id: 't2', title: 'Ship', done: true }]],
        ]);
        let fetches = 0;
        const Todos = Replica.collection('todos', {
          group: ComputerGroup,
          schema: Todo,
          id: 'id',
          gcTime: 0,
          sync: ({ computer }) =>
            Sync.snapshot({
              fetch: () =>
                Effect.sync(() => {
                  fetches += 1;
                  return server.get(computer) ?? [];
                }),
            }),
        });
        const context = yield* Layer.build(
          Todos.layer.pipe(Layer.provideMerge(memory())),
        );
        yield* Effect.gen(function* () {
          const todos = yield* Todos;
          const mac = todos.at({ account: 'acct', computer: 'mac' });
          expect(fetches).toBe(0);
          yield* Effect.scoped(
            Effect.gen(function* () {
              const view = yield* live<any>(mac);
              yield* eventually(() => expect(view.toArray).toHaveLength(1));
              expect(view.toArray[0]).toMatchObject({
                id: 't1',
                $account: 'acct',
                $computer: 'mac',
              });
            }),
          );
          expect(fetches).toBe(1);
          yield* Effect.scoped(
            Effect.gen(function* () {
              const mounted = yield* mount(
                todos.at({ account: 'acct', computer: 'pc' }),
              );
              expect(mounted.current().loaded).toBe(true);
              yield* eventually(() =>
                expect(mounted.current().synced).toBe(true),
              );
            }),
          );
          const everything = yield* live<any>(
            todos.group({ account: 'acct' }).cachedOnly(),
          );
          yield* eventually(() =>
            expect(
              everything.toArray.map((row) => [row.$computer, row.id]).sort(),
            ).toEqual([
              ['mac', 't1'],
              ['pc', 't2'],
            ]),
          );
          const done = yield* live<any>(
            todos.group({ account: 'acct' }).cachedOnly(),
            (row) => eq(row.done, true),
          );
          yield* eventually(() =>
            expect(done.toArray.map((row) => row.id)).toEqual(['t2']),
          );
        }).pipe(Effect.provideContext(context));
      }),
    ));

  it('a group clears its subtree, and keep drops every other account', () =>
    run(
      Effect.gen(function* () {
        const Notes = Replica.collection('notes', {
          group: AccountGroup,
          schema: Account,
          id: 'id',
        });
        const context = yield* Layer.build(
          Notes.layer.pipe(Layer.provideMerge(memory())),
        );
        yield* Effect.gen(function* () {
          yield* Notes.effect.upsert({ account: 'a1' }, [
            { id: 'n1', name: 'x' },
          ]);
          yield* Notes.effect.upsert({ account: 'a2' }, [
            { id: 'n2', name: 'y' },
          ]);
          yield* Notes.effect.upsert({ account: 'a3' }, [
            { id: 'n3', name: 'z' },
          ]);
          const storage = yield* ReplicaStorage;
          expect([...(yield* storage.list(''))].sort()).toEqual([
            'account/a1/notes',
            'account/a2/notes',
            'account/a3/notes',
          ]);
          yield* AccountGroup.effect.keep(['a1', 'a2']);
          expect([...(yield* storage.list(''))].sort()).toEqual([
            'account/a1/notes',
            'account/a2/notes',
          ]);
          const notes = yield* Notes;
          const view = yield* live<any>(notes.at({ account: 'a1' }));
          yield* eventually(() => expect(view.toArray).toHaveLength(1));
          yield* AccountGroup.effect.clear({ account: 'a1' });
          yield* eventually(() => expect(view.toArray).toHaveLength(0));
          expect([...(yield* storage.list(''))]).toEqual(['account/a2/notes']);
          const inspection = yield* AccountGroup.inspect.effect.snapshot;
          expect(inspection.branches).toEqual(['account/a2/notes']);
        }).pipe(Effect.provideContext(context));
      }),
    ));
});
