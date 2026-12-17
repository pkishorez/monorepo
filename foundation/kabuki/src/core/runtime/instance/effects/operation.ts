import { Cause, Data, Deferred, Effect, Queue } from 'effect';
import type { Scope } from 'effect';
import type { OperationDefinition, Tagged } from '../../../actor/index.ts';
import type { From } from '../../../snapshot/index.ts';
import type { Own } from './host.ts';

/**
 * The Instance has stopped, before or while answering an Operation, or while
 * `until` waited on it; or the Runtime is stopped, so a Message Sent to
 * `instance` is refused.
 *
 * `operation` names the Operation asked, if one was.
 */
export class Stopped extends Data.TaggedError('Stopped')<{
  readonly instance: string;
  readonly operation?: string;
}> {
  override get message() {
    return this.operation === undefined
      ? `[@kestack/kabuki] ${this.instance} is not running: the Runtime is stopped, or the Instance has stopped`
      : `[@kestack/kabuki] ${this.instance} cannot answer Operation "${this.operation}": it has stopped, or the Runtime is stopped`;
  }
}

export class Cancels {
  readonly #cancels = new Set<() => void>();
  cancel() {
    for (const each of this.#cancels) each();
    this.#cancels.clear();
  }
  hold(cancel: () => void) {
    this.#cancels.add(cancel);
    return () => void this.#cancels.delete(cancel);
  }
}

const selfOf = (own: Own, name: string) => {
  const from: From = { kind: 'operation', instance: own.path, name };
  return {
    ...own.self,
    send: (message: Tagged) => Effect.sync(() => own.deliver(message, from)),
  };
};

export type Answering = Effect.Effect<unknown, unknown, Scope.Scope>;

const queueOf = (
  answer: (
    give: (value: unknown) => Effect.Effect<unknown>,
  ) => Effect.Effect<never, unknown>,
) =>
  Effect.gen(function* () {
    const queue = yield* Effect.acquireRelease(
      Queue.bounded<unknown, unknown>(0),
      Queue.shutdown,
    );
    yield* Effect.forkScoped(
      Effect.catchCause(
        answer((value) => Queue.offer(queue, value)),
        (cause) => Queue.failCause(queue, cause),
      ),
      { startImmediately: true },
    );
    return Queue.asDequeue(queue);
  });

export const ask = (
  own: Own,
  definition: OperationDefinition,
  name: string,
  args: unknown,
  cancels: Cancels,
): Answering => {
  const input = args === undefined && definition.objectArgs ? {} : args;
  const answered = (what: string) => (value: unknown) =>
    Effect.sync(() => definition.check.result(value, what));
  const answering = <A>(
    receive: (answer: unknown) => Effect.Effect<A, unknown>,
  ) =>
    Effect.gen(function* () {
      definition.check.args(input, `the args of Operation "${name}"`);
      const cancelled = yield* Deferred.make<never, Stopped>();
      const stop = Effect.fail(
        new Stopped({ instance: own.path, operation: name }),
      );
      const run = Effect.flatMap(Deferred.await(own.above), (services) =>
        (
          definition.run(selfOf(own, name), input) as Effect.Effect<
            unknown,
            unknown
          >
        ).pipe(
          Effect.flatMap(receive),
          Effect.tapError((error) =>
            Effect.sync(() => {
              if (!definition.stream || !Cause.isDone(error))
                definition.check.error(
                  error,
                  `the failure of Operation "${name}"`,
                );
            }),
          ),
          Effect.provideContext(services),
          Effect.scoped,
        ),
      );
      return yield* Effect.acquireUseRelease(
        Effect.sync(() =>
          cancels.hold(() => void Deferred.doneUnsafe(cancelled, stop)),
        ),
        () => Effect.raceFirst(run, Deferred.await(cancelled)),
        (release) => Effect.sync(release),
      );
    });

  if (!definition.stream)
    return answering((answer) =>
      Effect.as(answered(`the answer of Operation "${name}"`)(answer), answer),
    );
  return queueOf((give) =>
    answering((source) =>
      Queue.take(source as Queue.Dequeue<unknown, unknown>).pipe(
        Effect.tap(answered(`a value of Operation "${name}"`)),
        Effect.flatMap(give),
        Effect.forever,
      ),
    ),
  );
};

export const stopped = (
  stream: boolean,
  instance: string,
  operation: string,
): Answering => {
  const failed = Effect.fail(new Stopped({ instance, operation }));
  return stream ? queueOf(() => failed) : failed;
};
