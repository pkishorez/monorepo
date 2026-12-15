import { Effect, Exit, Fiber, Layer, Schema, Stream } from 'effect';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { ReplicaMemory } from '../../../storage/memory.js';
import type { ReplicaMutationError } from '../../../index.js';
import {
  Refused,
  Todos,
  appLayer,
  eventually,
  inApp,
  makeTransfer,
  run,
  seed,
  views,
} from './fixtures.js';
import type { Server, TransferError } from './fixtures.js';
import { Replica } from '../../../index.js';

const { mutation, transactions } = Replica;

const makeDeleteTodo = () =>
  mutation('DeleteTodo', {
    requires: { todos: Todos },
    args: Schema.Struct({ account: Schema.String, id: Schema.String }),
    optimistic: (a, { todos }) => todos.at({ account: a.account }).delete(a.id),
    run: () => Effect.fail(new Refused()),
  });

const failing: Server = {
  next: Effect.fail({ _tag: 'TransferError', reason: 'busy' }),
  fee: 0,
  calls: 0,
};

const transferArgs = {
  account: 'a1',
  from: 'w1',
  to: 'w2',
  amount: 10,
  entryId: 'e1',
};

describe('Replica.transactions', () => {
  it('lists several mutations as one typed union', () =>
    inApp(
      Effect.gen(function* () {
        const server = { ...failing };
        const Transfer = makeTransfer(server);
        const DeleteTodo = makeDeleteTodo();
        const AppTransactions = transactions([Transfer, DeleteTodo]);
        type AppTx = (typeof AppTransactions.data.initial)[number];

        const label = (tx: AppTx): string => {
          switch (tx._tag) {
            case 'Transfer':
              expectTypeOf(tx.args.amount).toEqualTypeOf<number>();
              expectTypeOf(tx.error).toEqualTypeOf<
                TransferError | ReplicaMutationError | null
              >();
              return `${tx.args.from}->${tx.args.to}: ${tx.error?._tag}`;
            case 'DeleteTodo':
              expectTypeOf(
                tx.error,
              ).toEqualTypeOf<ReplicaMutationError | null>();
              return `delete ${tx.args.id}: ${tx.error?._tag}`;
          }
        };

        yield* seed;
        yield* Todos.effect.upsert({ account: 'a1' }, [
          { id: 't1', title: 'Plan' },
        ]);
        yield* views;
        const seen: Array<ReadonlyArray<string>> = [];
        yield* Effect.forkScoped(
          Stream.runForEach(AppTransactions.effect.stream, (list) =>
            Effect.sync(() => void seen.push(list.map(label))),
          ),
        );
        yield* Effect.exit(Transfer.effect.run(transferArgs));
        yield* Effect.exit(DeleteTodo.effect.run({ account: 'a1', id: 't1' }));

        const list = yield* AppTransactions.effect.snapshot;
        expect(list.map(label)).toEqual([
          'w1->w2: TransferError',
          'delete t1: ReplicaMutationError',
        ]);
        expect(
          Schema.decodeUnknownSync(AppTransactions.data.schema)(
            Schema.encodeSync(AppTransactions.data.schema)(list),
          ),
        ).toEqual(list);
        expect(yield* Transfer.transactions.effect.snapshot).toHaveLength(1);
        expect(yield* DeleteTodo.transactions.effect.snapshot).toHaveLength(1);
        yield* eventually(() =>
          expect(seen.at(-1)).toEqual([
            'w1->w2: TransferError',
            'delete t1: ReplicaMutationError',
          ]),
        );

        server.next = Effect.void;
        yield* AppTransactions.effect.retry(list[0]!.id);
        yield* AppTransactions.effect.dismiss(list[1]!.id);
        expect(yield* AppTransactions.effect.snapshot).toEqual([]);
        expect(server.calls).toBe(2);
      }),
    ));

  it('leaves a failed record as it is when another mutation is asked to retry it', () =>
    inApp(
      Effect.gen(function* () {
        const Transfer = makeTransfer({ ...failing });
        const DeleteTodo = makeDeleteTodo();
        yield* seed;
        yield* views;
        yield* Effect.exit(Transfer.effect.run(transferArgs));
        const [failed] = yield* Transfer.transactions.effect.snapshot;
        const exit = yield* Effect.exit(DeleteTodo.effect.retry(failed!.id));
        expect(exit).toEqual(
          Exit.fail({
            _tag: 'ReplicaMutationError',
            message: `no failed transaction ${failed!.id}`,
          }),
        );
        expect(yield* Transfer.transactions.effect.snapshot).toEqual([failed]);
      }),
    ));

  it('keeps one ledger per runtime, even over shared storage', () =>
    run(
      Effect.gen(function* () {
        const Transfer = makeTransfer({ ...failing });
        const shared = ReplicaMemory.shared();
        const first = yield* Layer.build(appLayer(shared.layer()));
        const second = yield* Layer.build(appLayer(shared.layer()));
        yield* Effect.gen(function* () {
          yield* seed;
          yield* views;
          yield* Effect.exit(Transfer.effect.run(transferArgs));
        }).pipe(Effect.provideContext(first));
        expect(
          yield* Transfer.transactions.effect.snapshot.pipe(
            Effect.provideContext(first),
          ),
        ).toHaveLength(1);
        expect(
          yield* Transfer.transactions.effect.snapshot.pipe(
            Effect.provideContext(second),
          ),
        ).toEqual([]);
      }),
    ));

  it('follows the list through .read() for a Kabuki data entry', () =>
    inApp(
      Effect.gen(function* () {
        const Transfer = makeTransfer({ ...failing });
        const values: Array<number> = [];
        const reading = yield* Effect.forkChild(
          Transfer.transactions.read().read({
            set: (list) => Effect.sync(() => void values.push(list.length)),
          }),
        );
        yield* eventually(() => expect(values).toEqual([0]));
        yield* seed;
        yield* views;
        yield* Effect.exit(Transfer.effect.run(transferArgs));
        yield* eventually(() => expect(values.at(-1)).toBe(1));
        expect(Transfer.transactions.data.initial).toEqual([]);
        yield* Fiber.interrupt(reading);
      }),
    ));
});
