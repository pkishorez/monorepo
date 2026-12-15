import { Effect, Exit, Fiber, Layer, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { Replica } from '../../../index.js';
import { Sync } from '../../tables/index.js';
import type { RowSync } from '../../tables/index.js';
import { ReplicaMemory } from '../../../storage/memory.js';
import {
  AccountGroup,
  Refused,
  Todo,
  Todos,
  balances,
  eventually,
  gate,
  inApp,
  live,
  makeTransfer,
  run,
  seed,
  views,
} from './fixtures.js';
import type { Server } from './fixtures.js';

const { mutation } = Replica;

const transferArgs = {
  account: 'a1',
  from: 'w1',
  to: 'w2',
  amount: 10,
  entryId: 'e1',
};

describe('a mutation', () => {
  it('rolls back a failed delete: the row comes back synced and the failure is recorded', () =>
    inApp(
      Effect.gen(function* () {
        const DeleteTodo = mutation('DeleteTodo', {
          requires: { todos: Todos },
          args: Schema.Struct({ account: Schema.String, id: Schema.String }),
          optimistic: (a, { todos }) =>
            todos.at({ account: a.account }).delete(a.id),
          run: () => Effect.fail(new Refused()),
        });
        yield* Todos.effect.upsert({ account: 'a1' }, [
          { id: 't1', title: 'Plan' },
        ]);
        const todos = yield* Todos;
        const view = yield* live<
          typeof Todo.Type & { readonly $sync: RowSync }
        >(todos.at({ account: 'a1' }));
        yield* eventually(() => expect(view.toArray).toHaveLength(1));
        const pending = gate();
        const fiber = yield* Effect.forkChild(
          pending.wait.pipe(
            Effect.andThen(DeleteTodo.effect.run({ account: 'a1', id: 't1' })),
          ),
        );
        const exit = yield* Effect.exit(
          Effect.gen(function* () {
            pending.open();
            return yield* Fiber.join(fiber);
          }),
        );
        expect(Exit.isFailure(exit)).toBe(true);
        yield* eventually(() =>
          expect(
            view.toArray.map((row) => [Replica.value(row), row.$sync]),
          ).toEqual([[{ id: 't1', title: 'Plan' }, { status: 'synced' }]]),
        );
        const [tx] = yield* DeleteTodo.transactions.effect.snapshot;
        expect(tx).toMatchObject({
          _tag: 'DeleteTodo',
          status: 'failed',
          args: { account: 'a1', id: 't1' },
          error: { _tag: 'ReplicaMutationError', message: 'Refused' },
          attempts: 1,
        });
      }),
    ));

  it('hides a deleted row while it is pending', () =>
    inApp(
      Effect.gen(function* () {
        const hold = gate();
        const DeleteTodo = mutation('DeleteTodo', {
          requires: { todos: Todos },
          args: Schema.Struct({ account: Schema.String, id: Schema.String }),
          optimistic: (a, { todos }) =>
            todos.at({ account: a.account }).delete(a.id),
          run: () => hold.wait,
          commit: (_, a, { todos }) =>
            todos.at({ account: a.account }).remove([a.id]),
        });
        yield* Todos.effect.upsert({ account: 'a1' }, [
          { id: 't1', title: 'Plan' },
        ]);
        const todos = yield* Todos;
        const view = yield* live<typeof Todo.Type>(todos.at({ account: 'a1' }));
        yield* eventually(() => expect(view.toArray).toHaveLength(1));
        const fiber = yield* Effect.forkChild(
          DeleteTodo.effect.run({ account: 'a1', id: 't1' }),
        );
        yield* eventually(() => expect(view.toArray).toHaveLength(0));
        expect(yield* DeleteTodo.transactions.effect.snapshot).toMatchObject([
          { status: 'pending' },
        ]);
        hold.open();
        yield* Fiber.join(fiber);
        expect(view.toArray).toHaveLength(0);
        expect(yield* DeleteTodo.transactions.effect.snapshot).toEqual([]);
      }),
    ));

  it('applies a Transfer across two collections and a single, and undoes all of it together', () =>
    inApp(
      Effect.gen(function* () {
        const hold = gate();
        const server: Server = {
          next: hold.wait.pipe(
            Effect.andThen(
              Effect.fail({ _tag: 'TransferError' as const, reason: 'limit' }),
            ),
          ),
          fee: 0,
          calls: 0,
        };
        const Transfer = makeTransfer(server);
        yield* seed;
        const { wallets, entries, billing } = yield* views;
        yield* eventually(() =>
          expect(balances(wallets)).toEqual({
            w1: [100, 'synced'],
            w2: [0, 'synced'],
          }),
        );
        yield* eventually(() => expect(billing.toArray).toHaveLength(1));
        const fiber = yield* Effect.forkChild(
          Effect.exit(Transfer.effect.run(transferArgs)),
        );
        yield* eventually(() => {
          expect(balances(wallets)).toEqual({
            w1: [90, 'pending'],
            w2: [10, 'pending'],
          });
          expect(entries.toArray).toMatchObject([
            {
              id: 'e1',
              amount: -10,
              $sync: { status: 'pending', op: 'insert' },
            },
          ]);
          expect(billing.toArray).toMatchObject([
            { total: 10, $sync: { status: 'pending', op: 'update' } },
          ]);
        });
        expect(yield* Transfer.transactions.effect.snapshot).toMatchObject([
          {
            _tag: 'Transfer',
            status: 'pending',
            args: transferArgs,
            error: null,
          },
        ]);
        hold.open();
        const exit = yield* Fiber.join(fiber);
        expect(exit).toEqual(
          Exit.fail({ _tag: 'TransferError', reason: 'limit' }),
        );
        yield* eventually(() => {
          expect(balances(wallets)).toEqual({
            w1: [100, 'synced'],
            w2: [0, 'synced'],
          });
          expect(entries.toArray).toEqual([]);
          expect(billing.toArray).toMatchObject([
            { total: 0, $sync: { status: 'synced' } },
          ]);
        });
        expect(yield* Transfer.transactions.effect.snapshot).toMatchObject([
          {
            status: 'failed',
            error: { _tag: 'TransferError', reason: 'limit' },
          },
        ]);
      }),
    ));

  it('commits with no frame where a row goes back to its old value', () =>
    inApp(
      Effect.gen(function* () {
        const hold = gate();
        const server: Server = { next: hold.wait, fee: 1, calls: 0 };
        const Transfer = makeTransfer(server);
        yield* seed;
        const { wallets, entries, billing } = yield* views;
        yield* eventually(() => expect(wallets.toArray).toHaveLength(2));
        yield* eventually(() => expect(billing.toArray).toHaveLength(1));
        const seen: Array<number | undefined> = [];
        const watch = wallets.subscribeChanges(() =>
          seen.push(wallets.toArray.find((row) => row.id === 'w1')?.balance),
        );
        const fiber = yield* Effect.forkChild(
          Transfer.effect.run(transferArgs),
        );
        yield* eventually(() => expect(seen).toContain(90));
        hold.open();
        yield* Fiber.join(fiber);
        yield* eventually(() => {
          expect(balances(wallets)).toEqual({
            w1: [89, 'synced'],
            w2: [10, 'synced'],
          });
          expect(entries.toArray).toMatchObject([
            { id: 'e1', $sync: { status: 'synced' } },
          ]);
          expect(billing.toArray).toMatchObject([
            { total: 11, $sync: { status: 'synced' } },
          ]);
        });
        watch.unsubscribe();
        expect(seen.slice(seen.indexOf(90))).not.toContain(100);
        expect(seen.at(-1)).toBe(89);
        expect(yield* Transfer.transactions.effect.snapshot).toEqual([]);
      }),
    ));

  it('inserts an answer in place of its optimistic row, and leaves a newer row the list brought', () =>
    inApp(
      Effect.gen(function* () {
        const hold = gate();
        const AddTodo = mutation('AddTodo', {
          requires: { todos: Todos },
          args: Schema.Struct({ id: Schema.String }),
          optimistic: (a, { todos }) =>
            todos
              .at({ account: 'a1' })
              .insert({ id: `new-${a.id}`, title: 'New' }),
          run: (a) => Effect.as(hold.wait, { id: a.id, title: 'Answered' }),
          commit: (todo, _, { todos }) =>
            todos.at({ account: 'a1' }).insert([todo]),
        });
        const todos = yield* Todos;
        const view = yield* live<typeof Todo.Type>(todos.at({ account: 'a1' }));
        const adding = yield* Effect.forkChild(
          Effect.all(
            [
              AddTodo.effect.run({ id: 't1' }),
              AddTodo.effect.run({ id: 't2' }),
            ],
            { concurrency: 'unbounded' },
          ),
        );
        yield* eventually(() => expect(view.toArray).toHaveLength(2));
        yield* Todos.effect.upsert({ account: 'a1' }, [
          { id: 't1', title: 'Newer' },
        ]);
        hold.open();
        yield* Fiber.join(adding);
        expect(view.toArray.map(({ id, title }) => [id, title]).sort()).toEqual(
          [
            ['t1', 'Newer'],
            ['t2', 'Answered'],
          ],
        );
      }),
    ));

  it('refreshes the touched partitions when commit is left out', () =>
    run(
      Effect.gen(function* () {
        let fetches = 0;
        const server = [{ id: 't1', title: 'Plan' }];
        const Synced = Replica.collection('synced-todos', {
          group: AccountGroup,
          schema: Todo,
          id: 'id',
          sync: () =>
            Sync.snapshot({
              fetch: () =>
                Effect.sync(() => {
                  fetches += 1;
                  return [...server];
                }),
            }),
        });
        const Rename = mutation('Rename', {
          requires: { todos: Synced },
          args: Schema.Struct({ id: Schema.String, title: Schema.String }),
          optimistic: (a, { todos }) =>
            todos.at({ account: 'a1' }).update(a.id, (draft) => {
              draft.title = a.title;
            }),
          run: (a) =>
            Effect.sync(() => {
              server[0] = { id: a.id, title: `${a.title} (saved)` };
            }),
        });
        const context = yield* Layer.build(
          Synced.layer.pipe(Layer.provideMerge(ReplicaMemory.layer())),
        );
        yield* Effect.gen(function* () {
          const todos = yield* Synced;
          const view = yield* live<typeof Todo.Type>(
            todos.at({ account: 'a1' }),
          );
          yield* eventually(() =>
            expect(view.toArray).toMatchObject([{ title: 'Plan' }]),
          );
          const before = fetches;
          yield* Rename.effect.run({ id: 't1', title: 'Ship' });
          yield* eventually(() =>
            expect(view.toArray).toMatchObject([{ title: 'Ship (saved)' }]),
          );
          expect(fetches).toBeGreaterThan(before);
        }).pipe(Effect.provideContext(context));
      }),
    ));

  it('refreshes and settles when commit dies after the backend took the change', () =>
    run(
      Effect.gen(function* () {
        let fetches = 0;
        const server = [{ id: 't1', title: 'Plan' }];
        const Synced = Replica.collection('broken-commit-todos', {
          group: AccountGroup,
          schema: Todo,
          id: 'id',
          sync: () =>
            Sync.snapshot({
              fetch: () =>
                Effect.sync(() => {
                  fetches += 1;
                  return [...server];
                }),
            }),
        });
        const Rename = mutation('Rename', {
          requires: { todos: Synced },
          args: Schema.Struct({ id: Schema.String, title: Schema.String }),
          optimistic: (a, { todos }) =>
            todos.at({ account: 'a1' }).update(a.id, (draft) => {
              draft.title = a.title;
            }),
          run: (a) =>
            Effect.sync(() => {
              server[0] = { id: a.id, title: `${a.title} (saved)` };
              return 'saved';
            }),
          commit: (_, a, { todos }) =>
            todos
              .at({ account: 'a1' })
              .upsert([{ id: a.id, title: 404 as never }]),
        });
        const context = yield* Layer.build(
          Synced.layer.pipe(Layer.provideMerge(ReplicaMemory.layer())),
        );
        yield* Effect.gen(function* () {
          const todos = yield* Synced;
          const view = yield* live<typeof Todo.Type>(
            todos.at({ account: 'a1' }),
          );
          yield* eventually(() =>
            expect(view.toArray).toMatchObject([{ title: 'Plan' }]),
          );
          const before = fetches;
          const exit = yield* Effect.exit(
            Rename.effect.run({ id: 't1', title: 'Ship' }),
          );
          expect(exit).toEqual(Exit.succeed('saved'));
          expect(yield* Rename.transactions.effect.snapshot).toEqual([]);
          expect(fetches).toBeGreaterThan(before);
          yield* eventually(() =>
            expect(view.toArray).toMatchObject([{ title: 'Ship (saved)' }]),
          );
        }).pipe(Effect.provideContext(context));
      }),
    ));

  it('keeps an inserted row shown until the refresh that confirms it lands', () =>
    run(
      Effect.gen(function* () {
        const server: Array<typeof Todo.Type> = [];
        const Synced = Replica.collection('slow-todos', {
          group: AccountGroup,
          schema: Todo,
          id: 'id',
          sync: () =>
            Sync.snapshot({
              fetch: () =>
                Effect.sleep('20 millis').pipe(Effect.as([...server])),
            }),
        });
        const Add = mutation('Add', {
          requires: { todos: Synced },
          args: Schema.Struct({ id: Schema.String, title: Schema.String }),
          optimistic: (a, { todos }) =>
            todos.at({ account: 'a1' }).insert({ id: a.id, title: a.title }),
          run: (a) =>
            Effect.sync(() => void server.push({ id: a.id, title: a.title })),
        });
        const context = yield* Layer.build(
          Synced.layer.pipe(Layer.provideMerge(ReplicaMemory.layer())),
        );
        yield* Effect.gen(function* () {
          const todos = yield* Synced;
          const view = yield* live<typeof Todo.Type>(
            todos.at({ account: 'a1' }),
          );
          yield* Effect.sleep('40 millis');
          const sizes: Array<number> = [];
          const watching = view.subscribeChanges(
            () => void sizes.push(view.toArray.length),
          );
          yield* Add.effect.run({ id: 't1', title: 'Ship' });
          yield* eventually(() =>
            expect(view.toArray).toMatchObject([
              { title: 'Ship', $sync: { status: 'synced' } },
            ]),
          );
          watching.unsubscribe();
          expect(sizes.slice(sizes.indexOf(1))).not.toContain(0);
        }).pipe(Effect.provideContext(context));
      }),
    ));

  it('rolls back when interrupted, and records the transaction as failed', () =>
    inApp(
      Effect.gen(function* () {
        let stopped = false;
        const server: Server = {
          next: Effect.never.pipe(
            Effect.onInterrupt(() =>
              Effect.sync(() => {
                stopped = true;
              }),
            ),
          ),
          fee: 0,
          calls: 0,
        };
        const Transfer = makeTransfer(server);
        yield* seed;
        const { wallets, entries } = yield* views;
        yield* eventually(() => expect(wallets.toArray).toHaveLength(2));
        const fiber = yield* Effect.forkChild(
          Transfer.effect.run(transferArgs),
        );
        yield* eventually(() =>
          expect(balances(wallets)).toMatchObject({ w1: [90, 'pending'] }),
        );
        yield* Fiber.interrupt(fiber);
        expect(stopped).toBe(true);
        yield* eventually(() => {
          expect(balances(wallets)).toEqual({
            w1: [100, 'synced'],
            w2: [0, 'synced'],
          });
          expect(entries.toArray).toEqual([]);
        });
        expect(yield* Transfer.transactions.effect.snapshot).toMatchObject([
          {
            status: 'failed',
            error: { _tag: 'ReplicaMutationError', message: 'interrupted' },
          },
        ]);
      }),
    ));

  it('retries a failed transaction with the same args, and dismisses one', () =>
    inApp(
      Effect.gen(function* () {
        const server: Server = {
          next: Effect.fail({ _tag: 'TransferError', reason: 'busy' }),
          fee: 0,
          calls: 0,
        };
        const Transfer = makeTransfer(server);
        yield* seed;
        const { wallets } = yield* views;
        yield* eventually(() => expect(wallets.toArray).toHaveLength(2));
        yield* Effect.exit(Transfer.effect.run(transferArgs));
        const [failed] = yield* Transfer.transactions.effect.snapshot;
        expect(failed).toMatchObject({ status: 'failed', attempts: 1 });

        const hold = gate();
        server.next = hold.wait;
        const fiber = yield* Effect.forkChild(
          Transfer.effect.retry(failed!.id),
        );
        yield* eventually(() =>
          expect(balances(wallets)).toMatchObject({ w1: [90, 'pending'] }),
        );
        expect(yield* Transfer.transactions.effect.snapshot).toMatchObject([
          {
            id: failed!.id,
            status: 'pending',
            attempts: 2,
            error: null,
            args: transferArgs,
          },
        ]);
        hold.open();
        yield* Fiber.join(fiber);
        expect(server.calls).toBe(2);
        expect(yield* Transfer.transactions.effect.snapshot).toEqual([]);
        yield* eventually(() =>
          expect(balances(wallets)).toEqual({
            w1: [90, 'synced'],
            w2: [10, 'synced'],
          }),
        );

        server.next = Effect.fail({ _tag: 'TransferError', reason: 'busy' });
        yield* Effect.exit(
          Transfer.effect.run({ ...transferArgs, entryId: 'e2' }),
        );
        const [again] = yield* Transfer.transactions.effect.snapshot;
        yield* Transfer.effect.dismiss(again!.id);
        expect(yield* Transfer.transactions.effect.snapshot).toEqual([]);
        const missing = yield* Effect.exit(Transfer.effect.retry(again!.id));
        expect(missing).toEqual(
          Exit.fail({
            _tag: 'ReplicaMutationError',
            message: `no failed transaction ${again!.id}`,
          }),
        );
      }),
    ));
});
