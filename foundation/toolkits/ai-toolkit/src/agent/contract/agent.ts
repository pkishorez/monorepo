import { Context, type Effect, type Stream } from 'effect';
import type { Reply } from '../../projection/index.ts';
import type { AgentError, Failed, NoSession } from './errors.ts';
import type {
  Answer,
  AskInput,
  Capabilities,
  Entry,
  ForkInput,
  Harness,
  Live,
  RunInput,
  SendInput,
  Status,
} from './types.ts';

export interface AgentService<H extends Harness = Harness> {
  readonly harness: H;
  readonly capabilities: Capabilities;
  run(input: RunInput<H>): Stream.Stream<Entry, AgentError>;
  send(input: SendInput<H>): Stream.Stream<Entry, AgentError>;
  fork(input: ForkInput<H>): Stream.Stream<Entry, AgentError>;
  readonly respond: (
    session: string,
    request: string,
    reply: Reply,
  ) => Effect.Effect<void, AgentError>;
  readonly cancel: (session: string) => Effect.Effect<void, NoSession>;
  readonly watch: (session: string) => Stream.Stream<Live>;
  readonly status: Effect.Effect<Status, Failed>;
  ask(input: AskInput<H>): Effect.Effect<Answer, AgentError>;
}

export class Agent extends Context.Service<Agent, AgentService>()(
  '@kestack/ai-toolkit/Agent',
) {}
