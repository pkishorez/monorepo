import { Context, Data, type Duration, type Effect } from 'effect';

export class CacheError extends Data.TaggedError('CacheError')<{
  readonly path: string;
  readonly message: string;
}> {}

export class Downloads extends Context.Service<
  Downloads,
  {
    readonly ensure: <E>(
      made: Made<E>,
    ) => Effect.Effect<string, E | CacheError>;
    readonly prune: (options: {
      readonly olderThan: Duration.Input;
      readonly keep?: ReadonlyArray<string>;
    }) => Effect.Effect<ReadonlyArray<string>, CacheError>;
  }
>()('Connect/service/Downloads') {}

export interface Made<E> {
  readonly file: string;
  readonly produce: (file: string) => Effect.Effect<void, E>;
}
