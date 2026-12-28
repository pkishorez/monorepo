import { Context, type Effect, type Stream } from 'effect';
import type { Event, Reply } from '../../projection/index.ts';
import type { AgentError, Failed, NoSession } from './errors.ts';
import type {
  Answer,
  AskInput,
  Capabilities,
  ForkInput,
  Harness,
  SendInput,
  Started,
  StartInput,
  Status,
} from './types.ts';

export interface AgentService<H extends Harness = Harness> {
  readonly harness: H;
  readonly capabilities: Capabilities;
  readonly status: Effect.Effect<Status, Failed>;
  readonly events: Stream.Stream<Event>;
  start(input: StartInput<H>): Effect.Effect<Started, AgentError>;
  send(input: SendInput<H>): Effect.Effect<Started, AgentError>;
  fork(input: ForkInput<H>): Effect.Effect<Started, AgentError>;
  readonly respond: (
    session: string,
    request: string,
    reply: Reply,
  ) => Effect.Effect<void, AgentError>;
  readonly cancel: (session: string) => Effect.Effect<void, NoSession | Failed>;
  readonly stopJob: (
    session: string,
    job: string,
  ) => Effect.Effect<void, AgentError>;
  readonly close: (session: string) => Effect.Effect<void>;
  ask(input: AskInput<H>): Effect.Effect<Answer, AgentError>;
}

export class Agent extends Context.Service<Agent, AgentService>()(
  '@kestack/ai-toolkit/Agent',
) {}
