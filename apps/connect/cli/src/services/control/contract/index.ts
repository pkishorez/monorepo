import { Context, type Effect, type Scope } from 'effect';
import type {
  ForceRefused,
  RunningConnection,
} from '../../../server/rpc/control/contract/index.js';

export class Control extends Context.Service<
  Control,
  {
    readonly answer: (
      answers: Answers,
    ) => Effect.Effect<void, never, Scope.Scope>;
    readonly answerPlugins: (
      answers: PluginsAnswers,
    ) => Effect.Effect<void, never, Scope.Scope>;
  }
>()('Cli/service/Control') {}

export interface Answers {
  readonly status: Effect.Effect<RunningConnection>;
  readonly stop: Effect.Effect<void>;
}

export interface PluginsAnswers {
  readonly force: (plugin: string) => Effect.Effect<void, ForceRefused>;
}
