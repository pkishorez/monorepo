import { Context, type Effect } from 'effect';
import type { AgentService } from '@kestack/ai-toolkit/agent';
import type {
  AgentsRefused,
  ModelChoice,
  Provider,
  ProviderState,
} from '@kestack/connect-protocol/agent';

export class Agents extends Context.Service<
  Agents,
  {
    readonly providers: Effect.Effect<
      ReadonlyArray<ProviderState>,
      AgentsRefused
    >;
    readonly setAgent: (
      provider: Provider,
      on: boolean,
    ) => Effect.Effect<void, AgentsRefused>;
    readonly models: Effect.Effect<ReadonlyArray<ModelChoice>, AgentsRefused>;
    readonly setModels: (
      models: ReadonlyArray<ModelChoice>,
    ) => Effect.Effect<void, AgentsRefused>;
    readonly agent: (
      provider: Provider,
    ) => Effect.Effect<AgentService, AgentsRefused>;
  }
>()('Cli/service/Agents') {}

export type { AgentService, ModelChoice, Provider, ProviderState };
