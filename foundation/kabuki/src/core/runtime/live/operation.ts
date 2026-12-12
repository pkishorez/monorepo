import { Data, Deferred, Effect, Option, Stream } from 'effect';
import type {
  AnyHeld,
  OperationDefinition,
  Tagged,
} from '../../actor/index.ts';
import type { From } from '../../snapshot/index.ts';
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

export class Asked {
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

export const ask = (
  own: Own,
  definition: OperationDefinition,
  name: string,
  args: unknown,
  asked: Asked,
): Effect.Effect<unknown, unknown> | Stream.Stream<unknown, unknown> => {
  const refused = new Stopped({ instance: own.address, operation: name });
  const start = Effect.gen(function* () {
    definition.check.args(args, `the args of Operation "${name}"`);
    const cancelled = yield* Deferred.make<never, Stopped>();
    const cancel = () =>
      void Deferred.doneUnsafe(cancelled, Effect.fail(refused));
    return { cancelled, cancel };
  });
  const servicesOr = (cancelled: Deferred.Deferred<never, Stopped>) =>
    Effect.raceFirst(Deferred.await(own.above), Deferred.await(cancelled));
  const answered = (what: string) => (value: unknown) =>
    Effect.sync(() => definition.check.result(value, what));
  const failed = (error: unknown) =>
    Effect.sync(() =>
      definition.check.error(error, `the failure of Operation "${name}"`),
    );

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

export type Answering =
  | Effect.Effect<unknown, unknown>
  | Stream.Stream<unknown, unknown>;

export const later = (stream: boolean, make: () => Answering): Answering =>
  stream
    ? Stream.suspend(() => make() as Stream.Stream<unknown, unknown>)
    : Effect.suspend(() => make() as Effect.Effect<unknown, unknown>);

export const stopped = (
  stream: boolean,
  instance: string,
  operation: string,
): Answering => {
  const error = new Stopped({ instance, operation });
  return stream ? Stream.fail(error) : Effect.fail(error);
};
