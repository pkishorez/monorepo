import { Context, Data, type Effect, type Scope, type Stream } from 'effect';
import type { InstanceStatuses } from '../../../server/rpc/heartbeat/contract/index.js';
import type {
  NoSuchInstance,
  OfInstance,
} from '../../../server/rpc/computer/contract/index.js';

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
  readonly statuses: Stream.Stream<InstanceStatuses>;
  readonly logFile: (
    instance: OfInstance,
  ) => Effect.Effect<string, NoSuchInstance>;
  readonly restart: (
    instance: OfInstance,
  ) => Effect.Effect<void, NoSuchInstance>;
}
