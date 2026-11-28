import { Context, Data } from 'effect';
import type { Effect, Stream } from 'effect';
import type { Part } from '../../../rpc/bot/contract/index.js';

export class AgentFailed extends Data.TaggedError('AgentFailed')<{
  readonly problem: string;
}> {}

export class Agent extends Context.Service<
  Agent,
  {
    readonly run: (
      input: AgentInput,
    ) => Stream.Stream<ReadonlyArray<Part>, AgentFailed>;
    readonly cancel: (session: string) => Effect.Effect<void>;
  }
>()('Bot/server/Agent') {}

export interface AgentMcp {
  readonly computer: string;
  readonly computerName: string;
  readonly plugin: string;
  readonly about: string;
  readonly url: string;
  readonly key: string;
}

export interface AgentUnavailable {
  readonly computerName: string;
  readonly plugin: string;
  readonly why: string;
}

export interface AgentReach {
  readonly mcps: ReadonlyArray<AgentMcp>;
  readonly unavailable: ReadonlyArray<AgentUnavailable>;
}

export interface AgentInput extends AgentReach {
  readonly session: string;
  readonly prompt: string;
  readonly computer: string;
}
