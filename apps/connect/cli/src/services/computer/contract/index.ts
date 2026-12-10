import { Context, Data, type Effect, type Scope, type Stream } from 'effect';
import type { Statuses } from '@kestack/connect-protocol/heartbeat';
import type {
  NoSuchPlugin,
  OfPlugin,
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
  readonly statuses: Stream.Stream<Statuses>;
  readonly logFile: (plugin: OfPlugin) => Effect.Effect<string, NoSuchPlugin>;
  readonly restart: (plugin: OfPlugin) => Effect.Effect<void, NoSuchPlugin>;
}
