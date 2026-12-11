import { Effect } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import { type DatabaseError } from '@kestack/std-toolkit/db';
import {
  Invalid,
  NotFound,
  Overdraft,
  PAGE_SIZE,
} from '../shared/calls/index.ts';
import { Entry, transferEntryIds, Wallet } from '../shared/records/index.ts';
import { pocketTable } from './storage/index.ts';

type Changes = {
  readonly wallets: ReadonlyArray<Entity<Wallet>>;
  readonly entries: ReadonlyArray<Entity<Entry>>;
};

const changes = (stored: ReadonlyArray<object | null>): Changes => {
  const records = stored.filter(
    (record): record is Entity<Wallet | Entry> => record !== null,
  );
  return {
    wallets: records.filter(
      (record) => record.meta._e === Wallet.name,
    ) as never,
    entries: records.filter((record) => record.meta._e === Entry.name) as never,
  };
};

const page = <T>(after: Entity<T> | null) => ({
  limit: PAGE_SIZE,
  ...(after === null ? {} : { after }),
});

const walletOf = (userId: string, id: string) =>
  Effect.flatMap(
    pocketTable.entities.wallets.get({ userId, id }, { excludeDeleted: true }),
    (wallet) =>
      wallet === null
        ? Effect.fail(new NotFound({ kind: 'wallet', id }))
        : Effect.succeed(wallet),
  );

const refuseOverdraft = (wallet: Entity<Wallet>, amount: number) =>
  wallet.value.balance + amount < 0
    ? Effect.fail(
        new Overdraft({
          walletId: wallet.value.id,
          balance: wallet.value.balance,
          amount,
        }),
      )
    : Effect.void;

const move = (userId: string, id: string, amount: number) =>
  pocketTable.entities.wallets.tx.update(
    { userId, id },
    (current) => ({ balance: current.balance + amount }),
    { check: (current) => current.balance + amount >= 0 },
  );

const isDatabaseError = (error: unknown): error is DatabaseError =>
  (error as { _tag?: unknown })._tag === 'DatabaseError';

const untilCommitted = <A, E, R>(
  write: Effect.Effect<A, E, R>,
): Effect.Effect<A, Exclude<E, DatabaseError>, R> =>
  write.pipe(
    Effect.retry({
      times: 3,
      while: (error) =>
        isDatabaseError(error) &&
        (error.reason._tag === 'TransactFailed' ||
          error.reason._tag === 'ItemAlreadyExists'),
    }),
    Effect.catch((error) =>
      isDatabaseError(error)
        ? Effect.die(error)
        : Effect.fail(error as Exclude<E, DatabaseError>),
    ),
  );

const createWallet = (userId: string, input: { id: string; name: string }) =>
  untilCommitted(
    Effect.gen(function* () {
      const existing = yield* pocketTable.entities.wallets.get({
        userId,
        id: input.id,
      });
      if (existing !== null) return changes([existing]);
      return changes([
        yield* pocketTable.entities.wallets.insert({
          ...input,
          userId,
          balance: 0,
        }),
      ]);
    }),
  );

const renameWallet = (userId: string, input: { id: string; name: string }) =>
  untilCommitted(
    Effect.gen(function* () {
      yield* walletOf(userId, input.id);
      return changes([
        yield* pocketTable.entities.wallets.getAndUpdate(
          { userId, id: input.id },
          { name: input.name },
        ),
      ]);
    }),
  );

const post = (
  userId: string,
  input: { id: string; walletId: string; amount: number; note: string },
) =>
  untilCommitted(
    Effect.gen(function* () {
      const done = yield* pocketTable.entities.entries.get({
        userId,
        id: input.id,
      });
      if (done !== null) {
        const wallet = yield* pocketTable.entities.wallets.get({
          userId,
          id: done.value.walletId,
        });
        return changes([wallet, done]);
      }
      if (input.amount === 0) {
        return yield* new Invalid({ reason: 'An entry moves some money' });
      }
      const wallet = yield* walletOf(userId, input.walletId);
      yield* refuseOverdraft(wallet, input.amount);
      return changes(
        yield* pocketTable.transact([
          yield* pocketTable.entities.entries.tx.insert({
            ...input,
            userId,
            kind: input.amount < 0 ? 'withdrawal' : 'deposit',
            transferId: null,
          }),
          yield* move(userId, input.walletId, input.amount),
        ]),
      );
    }),
  );

const transfer = (
  userId: string,
  input: { id: string; from: string; to: string; amount: number; note: string },
) =>
  untilCommitted(
    Effect.gen(function* () {
      const ids = transferEntryIds(input.id);
      const done = yield* pocketTable.entities.entries.get({
        userId,
        id: ids.from,
      });
      if (done !== null) {
        return changes([
          yield* pocketTable.entities.wallets.get({ userId, id: input.from }),
          yield* pocketTable.entities.wallets.get({ userId, id: input.to }),
          done,
          yield* pocketTable.entities.entries.get({ userId, id: ids.to }),
        ]);
      }
      if (input.from === input.to) {
        return yield* new Invalid({ reason: 'A transfer needs two wallets' });
      }
      if (input.amount <= 0) {
        return yield* new Invalid({ reason: 'A transfer moves some money' });
      }
      const from = yield* walletOf(userId, input.from);
      yield* walletOf(userId, input.to);
      yield* refuseOverdraft(from, -input.amount);
      const side = (id: string, walletId: string, amount: number) =>
        pocketTable.entities.entries.tx.insert({
          id,
          userId,
          walletId,
          amount,
          note: input.note,
          kind: 'transfer',
          transferId: input.id,
        });
      return changes(
        yield* pocketTable.transact([
          yield* side(ids.from, input.from, -input.amount),
          yield* side(ids.to, input.to, input.amount),
          yield* move(userId, input.from, -input.amount),
          yield* move(userId, input.to, input.amount),
        ]),
      );
    }),
  );

const deleteEntry = (userId: string, input: { id: string }) =>
  untilCommitted(
    Effect.gen(function* () {
      const entry = yield* pocketTable.entities.entries.get({
        userId,
        id: input.id,
      });
      if (entry === null) {
        return yield* new NotFound({ kind: 'entry', id: input.id });
      }
      const { transferId } = entry.value;
      const bothSides =
        transferId === null
          ? [entry]
          : (yield* Effect.forEach(
              Object.values(transferEntryIds(transferId)),
              (id) => pocketTable.entities.entries.get({ userId, id }),
            )).filter((side) => side !== null);
      const live = bothSides.filter((side) => !side.meta._d);
      if (live.length === 0) {
        const touched = yield* Effect.forEach(bothSides, (side) =>
          pocketTable.entities.wallets.get({ userId, id: side.value.walletId }),
        );
        return changes([...touched, ...bothSides]);
      }
      for (const side of live) {
        yield* refuseOverdraft(
          yield* walletOf(userId, side.value.walletId),
          -side.value.amount,
        );
      }
      const ops = yield* Effect.forEach(live, (side) =>
        Effect.gen(function* () {
          const remove = yield* pocketTable.entities.entries.tx.delete({
            userId,
            id: side.value.id,
          });
          const removeUnlessChangedSinceRead = {
            ...remove,
            apply: (...args: Parameters<typeof remove.apply>) =>
              Effect.map(remove.apply(...args), (applied) => ({
                ...applied,
                write: {
                  ...applied.write,
                  condition: {
                    kind: 'updated' as const,
                    value: side.meta._u,
                  },
                },
              })),
          };
          return [
            removeUnlessChangedSinceRead,
            yield* move(userId, side.value.walletId, -side.value.amount),
          ];
        }),
      );
      return changes(yield* pocketTable.transact(ops.flat()));
    }),
  );

const walletEntries = (
  userId: string,
  walletId: string,
  after: Entity<Entry> | null,
) =>
  Effect.gen(function* () {
    const found: Array<Entity<Entry>> = [];
    let cursor = after;
    while (found.length < PAGE_SIZE) {
      const { items, hasMore } = yield* pocketTable.entities.entries.query(
        'byUpdate',
        { pk: { userId }, '>=': null },
        page(cursor),
      );
      found.push(...items.filter(({ value }) => value.walletId === walletId));
      const last = items.at(-1);
      if (!hasMore || last === undefined) break;
      cursor = last;
    }
    return found.slice(0, PAGE_SIZE);
  }).pipe(Effect.orDie);

export const Ledger = {
  wallets: (userId: string, after: Entity<Wallet> | null) =>
    pocketTable.entities.wallets
      .query('byUpdate', { pk: { userId }, '>=': null }, page(after))
      .pipe(
        Effect.map(({ items }) => items),
        Effect.orDie,
      ),
  entries: (userId: string, after: Entity<Entry> | null) =>
    pocketTable.entities.entries
      .query('byUpdate', { pk: { userId }, '>=': null }, page(after))
      .pipe(
        Effect.map(({ items }) => items),
        Effect.orDie,
      ),
  walletEntries,
  createWallet,
  renameWallet,
  post,
  transfer,
  deleteEntry,
};
