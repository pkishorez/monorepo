import { Effect, Schema, Stream } from 'effect';
import type { Command } from '@kestack/kabuki';
import type { Scope } from 'effect';
import type { ReplicaStorage } from '../../contract/index.js';
import type { Requiring } from '../../contract/index.js';
import { Ledger } from './ledger.js';
import type { AnyTx } from './ledger.js';

type Codec<T> = Schema.Codec<T, any, never, never>;

/** What a transaction failed with when its error is not one its `error` Schema holds: a defect, an interruption, or a mutation with no `error`. */
export const ReplicaMutationError = Schema.TaggedStruct(
  'ReplicaMutationError',
  { message: Schema.String },
);
export type ReplicaMutationError = typeof ReplicaMutationError.Type;

export const ENTRY: unique symbol = Symbol.for(
  '@kestack/replica-toolkit/mutation',
) as never;

export interface Entry<T, Ids> {
  readonly name: string;
  readonly tx: Codec<T>;
  readonly retry: (id: string) => Effect.Effect<unknown, unknown, Ids>;
}

export interface Ledgered<T, Ids, Key> extends Requiring<Key> {
  readonly [ENTRY]: Entry<T, Ids>;
}

type AnyLedgered = Ledgered<any, any, any>;

type TxOf<M> = M extends Ledgered<infer T, any, any> ? T : never;
type IdsOf<M> = M extends Ledgered<any, infer Ids, any> ? Ids : never;
type KeyOf<M> = M extends Ledgered<any, any, infer Key> ? Key : never;
type ErrorOf<T> = T extends { readonly error: infer E }
  ? Exclude<E, null>
  : never;

/** The pending and failed transactions of some mutations, as one typed union: read as Kabuki data, retried and dismissed as Commands. */
export interface Transactions<T, Ids, Key> extends Requiring<Key> {
  /** The Shape's data entry: `{ schema, initial: [] }`. */
  readonly data: {
    readonly schema: Codec<ReadonlyArray<T>>;
    readonly initial: ReadonlyArray<T>;
  };
  /** The Build's data entry, which follows the list. */
  readonly read: () => {
    readonly read: (given: {
      readonly set: (value: ReadonlyArray<T>) => Effect.Effect<void>;
    }) => Effect.Effect<void, never, ReplicaStorage | Scope.Scope>;
  };
  /** Runs a failed transaction again with the same args. */
  readonly retry: (id: string) => Command<void, Ids>;
  /** Drops a failed transaction. */
  readonly dismiss: (id: string) => Command<void, ReplicaStorage>;
  readonly effect: {
    readonly stream: Stream.Stream<ReadonlyArray<T>, never, ReplicaStorage>;
    readonly snapshot: Effect.Effect<ReadonlyArray<T>, never, ReplicaStorage>;
    readonly retry: (
      id: string,
    ) => Effect.Effect<void, ErrorOf<T> | ReplicaMutationError, Ids>;
    readonly dismiss: (
      id: string,
    ) => Effect.Effect<void, never, ReplicaStorage>;
  };
}

export const missing = (id: string): ReplicaMutationError => ({
  _tag: 'ReplicaMutationError',
  message: `no failed transaction ${id}`,
});

export interface Commands {
  readonly command: <Args, Out, E, R>(
    name: string,
    run: (args: Args) => Effect.Effect<Out, E, R>,
  ) => (args: Args) => Command<Out | void, R>;
}

export const makeTransactions =
  (needs: Commands) =>
  <const M extends ReadonlyArray<AnyLedgered>>(
    mutations: M,
  ): Transactions<TxOf<M[number]>, IdsOf<M[number]>, KeyOf<M[number]>> => {
    type T = TxOf<M[number]>;
    const entries = new Map<string, Entry<unknown, unknown>>(
      mutations.map((mutation) => [mutation[ENTRY].name, mutation[ENTRY]]),
    );
    const services = [
      ...new Set(mutations.flatMap((mutation) => [...mutation.services])),
    ];
    const owns = (tag: string) => entries.has(tag);
    const mine = (tx: AnyTx) => owns(tx._tag);
    const schema = Schema.Array(
      Schema.Union([...entries.values()].map((entry) => entry.tx)),
    ) as unknown as Codec<ReadonlyArray<T>>;

    const stream = Ledger.stream(mine) as unknown as Stream.Stream<
      ReadonlyArray<T>,
      never,
      ReplicaStorage
    >;
    const snapshot = Ledger.snapshot(mine) as unknown as Effect.Effect<
      ReadonlyArray<T>,
      never,
      ReplicaStorage
    >;

    const retry = (id: string) =>
      Effect.flatMap(Ledger.tagOf(id), (tag) => {
        const entry = tag === undefined ? undefined : entries.get(tag);
        return entry === undefined ? Effect.fail(missing(id)) : entry.retry(id);
      }) as Effect.Effect<void, ErrorOf<T> | ReplicaMutationError, any>;

    const dismiss = (id: string) => Ledger.dismiss(owns, id);

    const names = [...entries.keys()].join(',');
    const retryCommand = needs.command(`transactions(${names}).retry`, retry);
    const dismissCommand = needs.command(
      `transactions(${names}).dismiss`,
      dismiss,
    );

    return {
      services,
      data: { schema, initial: [] },
      read: () => ({ read: ({ set }) => Stream.runForEach(stream, set) }),
      retry: retryCommand,
      dismiss: dismissCommand,
      effect: { stream, snapshot, retry, dismiss },
    } as Transactions<T, any, any>;
  };
