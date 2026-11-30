import { Data, Deferred, Effect, Option, Stream } from 'effect';
import type {
  AnyHeld,
  OperationDefinition,
  Tagged,
} from '../../actor/index.ts';
import type { From } from '../../snapshot/index.ts';
import type { Own } from './host.ts';

/*
 * Operations: what code outside the tree asks an Instance to do, and the
 * answer it gets, one value or a stream of them. One runs in the asker's
 * own fiber, as its Instance, with the Capabilities from above:
 *
 * 1. Start   with args its Schema takes, in whatever State the Instance
 *            is in: every Operation is written at the top.
 * 2. Run     reading the Instance, Sending it Messages, which the History
 *            keeps as Sent by the Operation, and waiting `until` what it
 *            holds passes a test. Its answer, each value of its stream and
 *            its failure are checked against their Schemas.
 * 3. End     when it answers, its asker stops waiting, or the Instance
 *            stops or the app starts over: then it is cancelled at once,
 *            before any finalizer runs, and its asker learns it was
 *            `Stopped`.
 */

/**
 * The Instance has stopped, before or while answering an Operation, or
 * while `until` waited on it; or the Runtime is stopped, so a Message Sent
 * to `instance` is refused. `operation` names the Operation asked, if one
 * was.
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

/** The Operations being answered by one Instance, each as the way to cancel it. */
export class Asked {
  readonly #cancels = new Set<() => void>();
  /** Cancels every Operation Asked here: each fails as Stopped. */
  cancel() {
    for (const each of this.#cancels) each();
    this.#cancels.clear();
  }
  /** Holds `cancel` until the Operation ends. */
  hold(cancel: () => void) {
    this.#cancels.add(cancel);
    return () => void this.#cancels.delete(cancel);
  }
}

/** What an Operation is handed as `self`: its Instance's, with a `send` that says what became of a Message, and `until`. */
const selfOf = (own: Own, name: string) => {
  const from: From = { kind: 'operation', instance: own.address, name };
  const { send: _, ...self } = own.self;
  return {
    ...self,
    send: (message: Tagged) => Effect.sync(() => own.deliver(message, from)),
    until: (test: (held: AnyHeld) => boolean) =>
      Effect.flatMap(
        Stream.runHead(Stream.filter(own.self.changes, test)),
        Option.match({
          onNone: () => Effect.never,
          onSome: (held) => Effect.succeed(held),
        }),
      ),
  };
};

/** Asks one Operation of an Instance: an Effect with its answer, or a Stream of its values; `Stopped` once it cannot answer. */
export const ask = (
  own: Own,
  definition: OperationDefinition,
  name: string,
  args: unknown,
  asked: Asked,
): Effect.Effect<unknown, unknown> | Stream.Stream<unknown, unknown> => {
  const refused = new Stopped({ instance: own.address, operation: name });
  // 1. Start: held at once, so an Instance that stops while the
  // Capabilities from above still build cancels it too.
  const start = Effect.gen(function* () {
    definition.check.args(args, `the args of Operation "${name}"`);
    const cancelled = yield* Deferred.make<never, Stopped>();
    const cancel = () =>
      void Deferred.doneUnsafe(cancelled, Effect.fail(refused));
    return { cancelled, cancel };
  });
  /** The Capabilities from above, once built, unless it is cancelled first. */
  const servicesOr = (cancelled: Deferred.Deferred<never, Stopped>) =>
    Effect.raceFirst(Deferred.await(own.above), Deferred.await(cancelled));
  const answered = (what: string) => (value: unknown) =>
    Effect.sync(() => definition.check.result(value, what));
  const failed = (error: unknown) =>
    Effect.sync(() =>
      definition.check.error(error, `the failure of Operation "${name}"`),
    );

  // 2. Run, and 3. End
  if (definition.stream)
    return Stream.unwrap(
      Effect.gen(function* () {
        const { cancelled, cancel } = yield* start;
        yield* Effect.acquireRelease(
          Effect.sync(() => asked.hold(cancel)),
          (release) => Effect.sync(release),
        );
        const services = yield* servicesOr(cancelled);
        return (
          definition.run(selfOf(own, name), args) as Stream.Stream<
            unknown,
            unknown,
            any
          >
        ).pipe(
          Stream.tap(answered(`a value of Operation "${name}"`)),
          Stream.tapError(failed),
          Stream.provideContext(services),
          Stream.interruptWhen(Deferred.await(cancelled)),
        );
      }),
    ) as Stream.Stream<unknown, unknown>;
  return Effect.gen(function* () {
    const { cancelled, cancel } = yield* start;
    const answer = Effect.flatMap(servicesOr(cancelled), (services) =>
      Effect.scoped(
        (
          definition.run(selfOf(own, name), args) as Effect.Effect<
            unknown,
            unknown,
            any
          >
        ).pipe(
          Effect.tap(answered(`the answer of Operation "${name}"`)),
          Effect.tapError(failed),
          Effect.provideContext(services),
        ),
      ),
    ) as Effect.Effect<unknown, unknown>;
    return yield* Effect.acquireUseRelease(
      Effect.sync(() => asked.hold(cancel)),
      () => Effect.raceFirst(answer, Deferred.await(cancelled)),
      (release) => Effect.sync(release),
    );
  });
};

/** An Effect or a Stream, as an Operation answers. */
export type Answering =
  | Effect.Effect<unknown, unknown>
  | Stream.Stream<unknown, unknown>;

/** An Operation's answer, made only once it is run: a Stream for one that answers with a stream, else an Effect. */
export const later = (stream: boolean, make: () => Answering): Answering =>
  stream
    ? Stream.suspend(() => make() as Stream.Stream<unknown, unknown>)
    : Effect.suspend(() => make() as Effect.Effect<unknown, unknown>);

/** An Operation that cannot be answered: `Stopped`, as a Stream or an Effect. */
export const stopped = (
  stream: boolean,
  instance: string,
  operation: string,
): Answering => {
  const error = new Stopped({ instance, operation });
  return stream ? Stream.fail(error) : Effect.fail(error);
};
