import { Context, Data, type Effect, type Scope, type Stream } from 'effect';
import type { PluginStatuses } from '../../../server/rpc/heartbeat/contract/index.js';
import type { NoSuchPlugin } from '../../../server/rpc/computer/contract/index.js';

export class ComputerApiFailed extends Data.TaggedError('ComputerApiFailed')<{
  readonly message: string;
}> {}

export class Computer extends Context.Service<
  Computer,
  {
    readonly answer: (
      socket: string,
      answers: ComputerAnswers,
    ) => Effect.Effect<void, ComputerApiFailed, Scope.Scope>;
  }
>()('Connect/service/Computer') {}

export interface ComputerAnswers {
  readonly reportNow: Effect.Effect<void>;
  readonly statuses: Stream.Stream<PluginStatuses>;
  readonly logFile: (plugin: string) => Effect.Effect<string, NoSuchPlugin>;
  readonly restart: (plugin: string) => Effect.Effect<void, NoSuchPlugin>;
}
