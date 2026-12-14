import { Deferred, Effect, Exit, Scope, Stream } from 'effect';
import { ReplicaStorageError } from '../../../contract/index.js';
import type { Table, TableChange } from '../../../contract/index.js';

export interface HandleOptions {
  readonly open: Effect.Effect<Table, ReplicaStorageError, Scope.Scope>;
  readonly scope: Scope.Scope;
  readonly path: string;
  readonly fingerprint: string;
  readonly heard: (change: TableChange) => Effect.Effect<void>;
  readonly removed: () => void;
  readonly reshaped: () => void;
}

export interface Handle {
  readonly table: Effect.Effect<Table, ReplicaStorageError>;
  readonly close: Effect.Effect<void>;
}

interface Attempt {
  readonly done: Deferred.Deferred<Table, ReplicaStorageError>;
  readonly scope: Scope.Closeable;
}

const interrupted = (path: string) =>
  new ReplicaStorageError({ message: `opening ${path} was interrupted` });

export const makeHandle = (options: HandleOptions): Handle => {
  const { path } = options;
  let current: Attempt | null = null;

  const reshape = (opened: Table) =>
    Effect.gen(function* () {
      const shape = yield* opened.meta('shape');
      if (shape === options.fingerprint) return;
      const stale = shape === undefined ? [] : yield* opened.read();
      yield* opened.write({
        put: [],
        remove: stale.map(({ id }) => id),
        meta: { shape: options.fingerprint },
      });
      options.reshaped();
    });

  const init = Effect.gen(function* () {
    const opened = yield* options.open;
    yield* reshape(opened);
    yield* Effect.forkScoped(Stream.runForEach(opened.changes, options.heard), {
      startImmediately: true,
    });
    yield* Effect.forkScoped(
      Effect.andThen(opened.removed, Effect.sync(options.removed)),
      { startImmediately: true },
    );
    return opened;
  });

  const open = Effect.uninterruptibleMask((restore) =>
    Effect.gen(function* () {
      const scope = yield* Scope.fork(options.scope);
      const attempt: Attempt = { done: Deferred.makeUnsafe(), scope };
      current = attempt;
      const exit = yield* Effect.exit(restore(Scope.provide(init, scope)));
      if (Exit.isFailure(exit)) {
        if (current === attempt) current = null;
        yield* Scope.close(scope, exit);
      }
      Deferred.doneUnsafe(
        attempt.done,
        Exit.hasInterrupts(exit) ? Effect.fail(interrupted(path)) : exit,
      );
      return yield* exit;
    }),
  );

  const table: Effect.Effect<Table, ReplicaStorageError> = Effect.suspend(() =>
    current === null ? open : Deferred.await(current.done),
  );

  const close = Effect.suspend(() => {
    const attempt = current;
    current = null;
    if (attempt === null) return Effect.void;
    return Effect.andThen(
      Effect.exit(Deferred.await(attempt.done)),
      Scope.close(attempt.scope, Exit.void),
    );
  });

  return { table, close };
};
