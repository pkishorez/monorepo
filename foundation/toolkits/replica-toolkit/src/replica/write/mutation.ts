import { Cause, Clock, Effect, Exit, Schema } from 'effect';
import type { Command } from '@kestack/kabuki';
import type { Context } from 'effect';
import { ReplicaStorage } from '../../contract/index.js';
import type { Requiring } from '../../contract/index.js';
import { attempt } from './attempt.js';
import type {
  CommitHandles,
  OptimisticHandles,
  Requirements,
  Shapes,
  Writes,
} from './handles.js';
import { Ledger } from './ledger.js';
import {
  ENTRY,
  ReplicaMutationError,
  makeTransactions,
  missing,
} from './transactions.js';
import type { Commands, Ledgered, Transactions } from './transactions.js';
import type { Tx } from './ledger.js';

type Codec<T> = Schema.Codec<T, any, never, never>;

type IdentifierOf<D> = D extends Context.Key<infer I, any> ? I : never;
type KeyOf<D> = D extends Requiring<infer Key> ? Key : never;

/** What `Replica.mutation` takes. */
export interface MutationOptions<
  D extends Requirements,
  S extends Codec<any>,
  A,
  E,
  RunE,
  R,
> {
  /** The Collections and Singles it writes, handed to `optimistic` and `commit`. */
  readonly requires: D;
  /** Its args: a Struct, ready as a Kabuki Message case. */
  readonly args: S;
  /** The Schema of what `run` fails with, kept in a failed transaction. */
  readonly error?: Codec<E>;
  /** Changes applied at once, across every required definition, all undone together on failure. */
  readonly optimistic: (
    args: S['Type'],
    requires: OptimisticHandles<D>,
  ) => void;
  /** The call to the backend. */
  readonly run: (args: S['Type']) => Effect.Effect<A, RunE, R>;
  /**
   * Confirmed values, landed before the optimistic layer drops.
   *
   * Left out, the touched partitions refresh.
   */
  readonly commit?: (
    result: A,
    args: S['Type'],
    requires: CommitHandles<D>,
  ) => void;
}

/** A mutation, as `Replica.mutation` gives it: `.args` for a Message, `.run` / `.retry` / `.dismiss` Commands, `.transactions`, and `.effect` beside them. */
export interface MutationDef<
  Name extends string,
  S extends Codec<any>,
  A,
  E,
  Ids,
  Key,
> extends Ledgered<Tx<Name, S['Type'], E | ReplicaMutationError>, Ids, Key> {
  readonly name: Name;
  /** Its args Schema, a Kabuki Message case. */
  readonly args: S;
  /** A Command that runs it and ends with no Message, or with the Message `done` or `failed` gives. */
  readonly run: {
    (args: S['Type']): Command<void, Ids>;
    <const Done = void, const Failed = void>(
      args: S['Type'],
      on: {
        readonly done?: (result: A) => Done;
        readonly failed?: (error: E | ReplicaMutationError) => Failed;
      },
    ): Command<Done | Failed | void, Ids>;
  };
  /** A Command that runs a failed transaction again with the same args. */
  readonly retry: (id: string) => Command<void, Ids>;
  /** A Command that drops a failed transaction. */
  readonly dismiss: (id: string) => Command<void, ReplicaStorage>;
  /** Its own pending and failed transactions. */
  readonly transactions: Transactions<
    Tx<Name, S['Type'], E | ReplicaMutationError>,
    Ids,
    Key
  >;
  readonly effect: {
    readonly run: (
      args: S['Type'],
    ) => Effect.Effect<A, E | ReplicaMutationError, Ids>;
    readonly retry: (
      id: string,
    ) => Effect.Effect<A, E | ReplicaMutationError, Ids>;
    readonly dismiss: (
      id: string,
    ) => Effect.Effect<void, never, ReplicaStorage>;
  };
}

const messageOf = (error: unknown): string => {
  if (typeof error === 'object' && error !== null) {
    const { message, _tag } = error as {
      readonly message?: unknown;
      readonly _tag?: unknown;
    };
    if (typeof message === 'string' && message !== '') return message;
    if (typeof _tag === 'string') return _tag;
    if (error instanceof Error) return error.name;
  }
  return String(error);
};

const newId = () => globalThis.crypto.randomUUID();

export interface MutationNeeds extends Commands {
  readonly writes: Writes;
}

export const makeMutation =
  (needs: MutationNeeds) =>
  <
    const Name extends string,
    const D extends Requirements,
    S extends Codec<any>,
    A,
    RunE,
    R = never,
    E = never,
  >(
    name: Name,
    options: MutationOptions<D, S, A, E, RunE, R>,
  ): MutationDef<
    Name,
    S,
    A,
    E,
    R | IdentifierOf<D[keyof D]> | ReplicaStorage,
    KeyOf<D[keyof D]> | typeof ReplicaStorage
  > => {
    type Args = S['Type'];
    type Failure = E | ReplicaMutationError;
    type Ids = R | IdentifierOf<D[keyof D]> | ReplicaStorage;

    const isError = Schema.is(
      Schema.toType(
        options.error === undefined
          ? ReplicaMutationError
          : Schema.Union([options.error, ReplicaMutationError]),
      ),
    );

    const errorOf = (cause: Cause.Cause<unknown>): Failure => {
      if (Cause.hasInterruptsOnly(cause))
        return { _tag: 'ReplicaMutationError', message: 'interrupted' };
      const found = Cause.findErrorOption(cause);
      const error = found._tag === 'Some' ? found.value : Cause.squash(cause);
      if (isError(error)) return error as Failure;
      return { _tag: 'ReplicaMutationError', message: messageOf(error) };
    };

    const definitions = Object.entries(options.requires);

    const shapesOf = Effect.gen(function* () {
      const shapes: Record<string, Shapes[string]> = {};
      for (const [field, definition] of definitions)
        shapes[field] = (yield* definition) as Shapes[string];
      return shapes as Shapes;
    });

    const commitOf = (args: Args) => {
      const commit = options.commit;
      if (commit === undefined) return undefined;
      return (result: A, handles: Readonly<Record<string, unknown>>) =>
        commit(result, args, handles as CommitHandles<D>);
    };

    const planOf = (id: string, args: Args) =>
      Effect.map(shapesOf, (shapes) => ({
        id,
        shapes,
        optimistic: (handles: Readonly<Record<string, unknown>>) =>
          options.optimistic(args, handles as OptimisticHandles<D>),
        backend: Effect.suspend(() => options.run(args)),
        commit: commitOf(args),
      }));

    const attemptOf = (id: string, args: Args) =>
      Effect.flatMap(planOf(id, args), (plan) => attempt(needs.writes, plan));

    const tracked = <X>(id: string, effect: Effect.Effect<X, unknown, any>) =>
      effect.pipe(
        Effect.catchCause((cause) =>
          Cause.hasInterruptsOnly(cause)
            ? Effect.failCause(cause)
            : Effect.fail(errorOf(cause)),
        ),
        Effect.onExit((exit) =>
          Exit.isSuccess(exit)
            ? Ledger.settle(id)
            : Ledger.fail(id, errorOf(exit.cause)),
        ),
      ) as Effect.Effect<X, Failure, Ids>;

    const decodeArgs = Schema.decodeUnknownSync(Schema.toType(options.args));

    const run = (given: Args) =>
      Effect.gen(function* () {
        const args = yield* Effect.try({
          try: () => decodeArgs(given) as Args,
          catch: (cause): ReplicaMutationError => ({
            _tag: 'ReplicaMutationError',
            message: messageOf(cause),
          }),
        });
        const id = newId();
        const createdAt = yield* Clock.currentTimeMillis;
        return yield* Effect.uninterruptibleMask((restore) =>
          Effect.andThen(
            Ledger.open({
              _tag: name,
              id,
              status: 'pending',
              args,
              error: null,
              attempts: 1,
              createdAt,
            }),
            tracked(id, restore(attemptOf(id, args))),
          ),
        );
      }) as Effect.Effect<A, Failure, Ids>;

    const owns = (tag: string) => tag === name;

    const retry = (id: string) =>
      Effect.uninterruptibleMask((restore) =>
        Effect.flatMap(Ledger.restart(owns, id), (found) =>
          found === undefined
            ? Effect.fail(missing(id))
            : tracked(id, restore(attemptOf(id, found.args as Args))),
        ),
      ) as Effect.Effect<A, Failure, Ids>;

    const dismiss = (id: string) => Ledger.dismiss(owns, id);

    const runCommand = needs.command(`${name}.run`, run);
    const retryCommand = needs.command(`${name}.retry`, retry);
    const dismissCommand = needs.command(`${name}.dismiss`, dismiss);

    const runWith = (
      args: Args,
      on?: {
        readonly done?: (result: A) => unknown;
        readonly failed?: (error: Failure) => unknown;
      },
    ) => {
      if (on === undefined) return runCommand(args);
      const { done, failed } = on;
      return needs.command(`${name}.run`, (given: Args) => {
        const ran = Effect.map(run(given), (result) => done?.(result));
        return failed === undefined
          ? ran
          : Effect.catch(ran, (error) => Effect.succeed(failed(error)));
      })(args);
    };

    const tx = Schema.Struct({
      _tag: Schema.Literal(name),
      id: Schema.String,
      status: Schema.Literals(['pending', 'failed']),
      args: options.args,
      error: Schema.NullOr(
        options.error === undefined
          ? ReplicaMutationError
          : Schema.Union([options.error, ReplicaMutationError]),
      ),
      attempts: Schema.Number,
      createdAt: Schema.Number,
    }) as unknown as Codec<Tx<Name, Args, Failure>>;

    const services = [
      ...new Set([
        ...definitions.flatMap(([, definition]) => [...definition.services]),
        ReplicaStorage,
      ]),
    ];

    const self = {
      name,
      args: options.args,
      services,
      [ENTRY]: { name, tx, retry },
      run: runWith,
      retry: retryCommand,
      dismiss: dismissCommand,
      effect: { run, retry, dismiss },
    };
    return Object.assign(self, {
      transactions: makeTransactions(needs)([self as never]),
    }) as never;
  };
