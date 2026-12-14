import { Context, type Effect, type Scope } from 'effect';
import type { AgentService } from '@kestack/ai-toolkit/agent';
import type { AgentsRefused } from '@kestack/connect-cloud-contract/agent';
import type {
  ModelChoice,
  Provider,
  ProviderState,
} from '@kestack/connect-plugin-contract/shared';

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
    readonly answer: (
      answers: SettingsAnswers,
    ) => Effect.Effect<void, never, Scope.Scope>;
  }
>()('Cli/service/Agents') {}

export interface AgentsSettings {
  readonly on: ReadonlyArray<Provider>;
  readonly models: ReadonlyArray<ModelChoice>;
}

export interface SettingsAnswers {
  readonly settings: Effect.Effect<AgentsSettings, AgentsRefused>;
  readonly setAgent: (
    provider: Provider,
    on: boolean,
  ) => Effect.Effect<void, AgentsRefused>;
  readonly setModels: (
    models: ReadonlyArray<ModelChoice>,
  ) => Effect.Effect<void, AgentsRefused>;
}

export type { AgentService, ModelChoice, Provider, ProviderState };
