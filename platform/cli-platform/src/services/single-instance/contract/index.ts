import { Context, Data } from 'effect';
import type { Effect, Scope } from 'effect';

export class AlreadyRunning extends Data.TaggedError('AlreadyRunning')<{}> {}

export class SingleInstanceFailed extends Data.TaggedError(
  'SingleInstanceFailed',
)<{ readonly message: string }> {}

export class SingleInstance extends Context.Service<
  SingleInstance,
  {
    readonly claim: Effect.Effect<
      void,
      AlreadyRunning | SingleInstanceFailed,
      Scope.Scope
    >;
  }
>()('CliPlatform/service/SingleInstance') {}
