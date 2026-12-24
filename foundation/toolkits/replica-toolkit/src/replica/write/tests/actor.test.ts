import { Actor, Runtime } from '@kestack/kabuki';
import { Effect, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { Replica } from '../../../index.js';
import {
  BillingSummary,
  Entries,
  Wallets,
  appLayer,
  eventually,
  makeTransfer,
  run,
} from './fixtures.js';
import type { Server } from './fixtures.js';
import { ReplicaMemory } from '../../../storage/memory.js';

const { transactions } = Replica;

const transferArgs = {
  account: 'a1',
  from: 'w1',
  to: 'w2',
  amount: 10,
  entryId: 'e1',
};

describe('a mutation in a Kabuki Actor', () => {
  it('runs as a Command with no Message, or with the Message done or failed gives', () =>
    run(
      Effect.gen(function* () {
        const server: Server = {
          next: Effect.fail({ _tag: 'TransferError', reason: 'busy' }),
          fee: 0,
          calls: 0,
        };
        const Transfer = makeTransfer(server);
        const AppTransactions = transactions([Transfer]);
        const Wallet = Actor.define('Wallet', {
          requires: Replica.requires(
            Transfer,
            AppTransactions,
            Wallets,
            Entries,
            BillingSummary,
          ),
          model: { log: Schema.Array(Schema.String) },
          message: {
            Transfer: Transfer.args,
            TransferLoud: Transfer.args,
            Transferred: { entryId: Schema.String },
            TransferFailed: { reason: Schema.String },
            Retry: { id: Schema.String },
            Dismiss: { id: Schema.String },
          },
          data: { pending: AppTransactions.data },
        });
        const WalletLive = Wallet.build({
          init: () => ({ model: { log: [] } }),
          data: { pending: AppTransactions.read() },
          on: {
            Transfer: (args) => ({ command: Transfer.run(args) }),
            TransferLoud: (args) => ({
              command: Transfer.run(args, {
                done: (result) => ({
                  _tag: 'Transferred',
                  entryId: result.entry.id,
                }),
                failed: (error) => ({
                  _tag: 'TransferFailed',
                  reason: error._tag,
                }),
              }),
            }),
            Transferred: ({ entryId }, { model }) => ({
              model: { log: [...model.log, `done ${entryId}`] },
            }),
            TransferFailed: ({ reason }, { model }) => ({
              model: { log: [...model.log, `failed ${reason}`] },
            }),
            Retry: ({ id }) => ({ command: AppTransactions.retry(id) }),
            Dismiss: ({ id }) => ({ command: AppTransactions.dismiss(id) }),
          },
        });
        const app = yield* Runtime.scoped(WalletLive, {
          layer: appLayer(ReplicaMemory.layer()),
        });

        app.root.send({ _tag: 'Transfer', ...transferArgs });
        yield* eventually(() =>
          expect(app.root.data.pending).toMatchObject({
            status: 'ready',
            value: [{ _tag: 'Transfer', status: 'failed', args: transferArgs }],
          }),
        );
        expect(app.root.model.log).toEqual([]);

        app.root.send({ _tag: 'TransferLoud', ...transferArgs, entryId: 'e2' });
        yield* eventually(() =>
          expect(app.root.model.log).toEqual(['failed TransferError']),
        );
        yield* eventually(() =>
          expect(app.root.data.pending.value).toHaveLength(2),
        );

        server.next = Effect.void;
        const [first, second] = app.root.data.pending.value!;
        app.root.send({ _tag: 'Retry', id: first!.id });
        app.root.send({ _tag: 'Dismiss', id: second!.id });
        yield* eventually(() =>
          expect(app.root.data.pending.value).toEqual([]),
        );

        app.root.send({ _tag: 'TransferLoud', ...transferArgs, entryId: 'e3' });
        yield* eventually(() =>
          expect(app.root.model.log).toEqual([
            'failed TransferError',
            'done e3',
          ]),
        );
        expect(server.calls).toBe(4);
      }),
    ));
});
