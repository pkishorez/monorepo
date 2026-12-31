import { Cause, Clock, Effect, Exit, Option, Schema } from 'effect';
import type { Command } from '@kestack/kabuki';
import type { Context } from 'effect';
import { ReplicaStorage } from '../../contract/index.js';
import type { Requiring, Target, Unsent } from '../../contract/index.js';
import { attempt, reconciled } from './attempt.js';
import { optimisticHandles, refreshAll } from './handles.js';
import type {
  CommitHandles,
  OptimisticHandles,
  Requirements,
  Shapes,
  Writes,
} from './handles.js';
import { Ledger } from './ledger.js';
import { Outboxes } from './outbox/index.js';
import type { QueuedMutation, Sent } from './outbox/index.js';
import {
  ENTRY,
  ReplicaMutationError,
  makeTransactions,
  missing,
} from './transactions.js';
import type { Commands, Ledgered, Transactions } from './transactions.js';
import type { QueuedTx, Tx } from './ledger.js';

type Codec<T> = Schema.Codec<T, any, never, never>;

type IdentifierOf<D> = D extends Context.Key<infer I, any> ? I : never;
type KeyOf<D> = D extends Requiring<infer Key> ? Key : never;

/** What `run` gets beside the args. */
export interface RunGiven {
  /** One id for this change, the same each time it is sent, so the backend can ignore one it already has. */
  readonly id: string;
}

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
  readonly run: (args: S['Type'], given: RunGiven) => Effect.Effect<A, RunE, R>;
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
  T = Tx<Name, S['Type'], E | ReplicaMutationError>,
> extends Ledgered<T, Ids, Key> {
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
  /** A Command that drops a failed transaction, or one still queued. */
  readonly dismiss: (id: string) => Command<void, ReplicaStorage>;
  /** Its own transactions that are not done. */
  readonly transactions: Transactions<T, Ids, Key>;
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

export const QUEUED: unique symbol = Symbol.for(
  '@kestack/replica-toolkit/queued-mutation',
) as never;

/** A mutation with a `queue`: `run` ends once the change is saved on disk, and what became of it is in `.transactions`. */
export interface QueuedMutationDef<
  Name extends string,
  S extends Codec<any>,
  E,
  Ids,
  Key,
> extends MutationDef<
  Name,
  S,
  void,
  E,
  Ids,
  Key,
  QueuedTx<Name, S['Type'], E | ReplicaMutationError>
> {
  readonly [QUEUED]: QueuedMutation<Ids>;
}

/** What `Replica.mutation` takes for a mutation that works offline. */
export interface QueuedMutationOptions<
  D extends Requirements,
  S extends Codec<any>,
  A,
  E,
  RunE,
  R,
> extends MutationOptions<D, S, A, E, RunE, R> {
  /**
   * Names the line a change waits in, which makes the mutation work offline.
   *
   * Every change is saved on disk, and those of one line are sent one at a time, in the order they were made. One that fails with `ReplicaOffline` stays and is sent again. Changes of several mutations share a line by giving the same string: put the account in it. `optimistic` must be safe on a row that already has the change.
   */
  readonly queue: (args: S['Type']) => string;
}

export interface MakeMutation {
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
    options: QueuedMutationOptions<D, S, A, E, RunE, R>,
  ): QueuedMutationDef<
    Name,
    S,
    E,
    R | IdentifierOf<D[keyof D]> | ReplicaStorage,
    KeyOf<D[keyof D]> | typeof ReplicaStorage
  >;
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
  >;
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

const isOffline = (error: unknown) =>
  typeof error === 'object' &&
  error !== null &&
  '_tag' in error &&
  error._tag === 'ReplicaOffline';

const newId = () => globalThis.crypto.randomUUID();

export interface MutationNeeds extends Commands {
  readonly writes: Writes;
}

export const makeMutation = (needs: MutationNeeds): MakeMutation =>
  (<D extends Requirements, S extends Codec<any>, A, RunE, R, E>(
    name: string,
    options:
      | MutationOptions<D, S, A, E, RunE, R>
      | QueuedMutationOptions<D, S, A, E, RunE, R>,
  ) => {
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
        backend: Effect.suspend(() => options.run(args, { id })),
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

    const refused = (cause: unknown): ReplicaMutationError => ({
      _tag: 'ReplicaMutationError',
      message: messageOf(cause),
    });

    const checked = (given: Args) =>
      Effect.try({ try: () => decodeArgs(given) as Args, catch: refused });

    const runNow = (args: Args) =>
      Effect.gen(function* () {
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

    const retryNow = (id: string) =>
      Effect.uninterruptibleMask((restore) =>
        Effect.flatMap(Ledger.restart(owns, id), (found) =>
          found === undefined
            ? Effect.fail(missing(id))
            : tracked(
                found.id,
                restore(attemptOf(found.id, found.args as Args)),
              ),
        ),
      ) as Effect.Effect<A, Failure, Ids>;

    const outbox = Effect.flatMap(Outboxes.sending(name), (found) =>
      found === undefined
        ? Effect.fail(refused(`${name} is not in Replica.outbox`))
        : Effect.succeed(found),
    );

    const kept = <X>(effect: Effect.Effect<X, unknown>) =>
      effect.pipe(
        Effect.uninterruptible,
        Effect.mapError(refused),
        Effect.catchDefect((cause) => Effect.fail(refused(cause))),
      );

    const runQueued = (args: Args) =>
      Effect.flatMap(outbox, (sending) =>
        kept(Effect.suspend(() => sending.add(name, args))),
      );

    const retryQueued = (id: string) =>
      Effect.gen(function* () {
        const retried = yield* kept((yield* outbox).retry(name, id));
        if (retried === 'missing') return yield* Effect.fail(missing(id));
        if (retried === 'unreadable')
          return yield* Effect.fail(
            refused(`the args of ${id} no longer fit ${name}`),
          );
      });

    const queue = 'queue' in options ? options.queue : undefined;
    const isQueued = queue !== undefined;

    const run = (given: Args) =>
      Effect.flatMap(checked(given), (args): Effect.Effect<any, any, any> =>
        isQueued ? runQueued(args) : runNow(args),
      ) as Effect.Effect<A, Failure, Ids>;

    const retry = (id: string) =>
      (isQueued ? retryQueued(id) : retryNow(id)) as Effect.Effect<
        A,
        Failure,
        Ids
      >;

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

    const failure = (
      options.error === undefined
        ? ReplicaMutationError
        : Schema.Union([options.error, ReplicaMutationError])
    ) as Codec<Failure>;

    const about = {
      _tag: Schema.Literal(name),
      id: Schema.String,
      error: Schema.NullOr(failure),
      attempts: Schema.Number,
      createdAt: Schema.Number,
    };
    const nowTx = Schema.Struct({
      ...about,
      status: Schema.Literals(['pending', 'failed']),
      args: options.args,
    });
    const queuedTx = Schema.Union([
      Schema.Struct({
        ...about,
        status: Schema.Literals(['queued', 'pending', 'failed']),
        args: options.args,
      }),
      Schema.Struct({
        ...about,
        status: Schema.Literal('unreadable'),
        args: Schema.Unknown,
      }),
    ]);
    const tx = isQueued ? queuedTx : nowTx;

    const savedArgs = Schema.toCodecJson(options.args);
    const savedError = Schema.toCodecJson(failure);

    const encodeError = (error: Failure): unknown =>
      Option.getOrElse(
        Option.filter(
          Schema.encodeUnknownOption(savedError)(error),
          Schema.is(Schema.Json),
        ),
        () => refused('its error could not be saved'),
      );
    const decodeError = Schema.decodeUnknownOption(savedError);

    const record = (
      shapes: Shapes,
      args: Args,
      add: (change: Unsent) => void = () => undefined,
    ) => {
      const touched = new Map<string, Target>();
      options.optimistic(
        args,
        optimisticHandles(needs.writes, shapes, touched, (target) =>
          target.unsent(add),
        ) as OptimisticHandles<D>,
      );
      return touched;
    };

    const touchedBy = (shapes: Shapes, args: Args) =>
      Effect.sync(() => record(shapes, args)).pipe(
        Effect.catchDefect(() => Effect.succeed(new Map<string, Target>())),
      );

    const sentWith = (
      shapes: Shapes,
      id: string,
      args: Args,
    ): Effect.Effect<Sent, never, R> =>
      Effect.gen(function* () {
        const touched = yield* touchedBy(shapes, args);
        const exit = yield* Effect.exit(
          Effect.suspend(() => options.run(args, { id })),
        );
        if (Exit.isSuccess(exit)) {
          const commit = commitOf(args);
          return {
            _tag: 'Landed',
            reconcile:
              commit === undefined
                ? null
                : Effect.ignore(
                    reconciled(
                      needs.writes,
                      { shapes, commit },
                      touched,
                      exit.value,
                    ),
                  ),
          };
        }
        const error = Cause.findErrorOption(exit.cause);
        return Option.isSome(error) && isOffline(error.value)
          ? { _tag: 'Offline' }
          : { _tag: 'Failed', error: encodeError(errorOf(exit.cause)) };
      });

    const opened = Effect.gen(function* () {
      const shapes = yield* shapesOf;
      const context = yield* Effect.context<R>();
      return {
        unsent: (args: unknown) => {
          const changes: Array<Unsent> = [];
          record(shapes, args, (change) => void changes.push(change));
          return changes;
        },
        send: (id: string, args: unknown) =>
          Effect.provideContext(sentWith(shapes, id, args), context),
        reread: (args: unknown) =>
          Effect.flatMap(touchedBy(shapes, args), refreshAll),
      };
    });

    const queued = {
      name,
      queue: (args: unknown) => String(queue?.(args)),
      encode: Schema.encodeSync(savedArgs),
      decode: Schema.decodeUnknownOption(savedArgs),
      decodeError: (stored: unknown) =>
        Option.getOrElse(decodeError(stored), () =>
          refused('its error can no longer be read'),
        ),
      open: opened,
    };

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
      [QUEUED]: queued,
      run: runWith,
      retry: retryCommand,
      dismiss: dismissCommand,
      effect: { run, retry, dismiss },
    };
    return Object.assign(self, {
      transactions: makeTransactions(needs)([self as never]),
    });
  }) as never;
