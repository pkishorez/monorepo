import { Context, Data } from 'effect';
import type { Effect, Stream } from 'effect';
import type { Part, WebTools } from '../../../../contract/index.ts';

export class Agent extends Context.Service<Agent, AgentService>()(
  'Bot/server/Agent',
) {}

export class AgentFailed extends Data.TaggedError('AgentFailed')<{
  readonly problem: string;
}> {}

export interface AgentService {
  readonly run: (
    input: AgentInput,
  ) => Stream.Stream<ReadonlyArray<Part>, AgentFailed>;
  readonly cancel: (chat: string) => Effect.Effect<void>;
}

export interface AgentMcp {
  readonly computer: string;
  readonly computerName: string;
  readonly plugin: string;
  readonly instance: string;
  readonly about: string;
  readonly url: string;
  readonly key: string;
}

export interface AgentUnavailable {
  readonly computerName: string;
  readonly plugin: string;
  readonly instance: string;
  readonly why: string;
}

export interface AgentReach {
  readonly computer: string;
  readonly mcps: ReadonlyArray<AgentMcp>;
  readonly unavailable: ReadonlyArray<AgentUnavailable>;
}

export interface AgentInput extends AgentReach {
  readonly chat: string;
  readonly prompt: string;
  readonly web: WebTools;
}
