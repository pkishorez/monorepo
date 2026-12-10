import { Context, type Effect, type Stream } from 'effect';
import type { Reply } from '../../projection/index.ts';
import type { AgentError, NotLive } from './errors.ts';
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
} from './types.ts';

export interface AgentService {
  readonly run: (input: RunInput) => Stream.Stream<Entry, AgentError>;
  readonly send: (input: SendInput) => Stream.Stream<Entry, AgentError>;
  readonly fork: (input: ForkInput) => Stream.Stream<Entry, AgentError>;
  readonly respond: (
    session: string,
    request: string,
    reply: Reply,
  ) => Effect.Effect<void, NotLive | AgentError>;
  readonly cancel: (session: string) => Effect.Effect<void, NotLive>;
  readonly watch: (session: string) => Stream.Stream<Live>;
  readonly capabilities: (harness: Harness) => Capabilities;
  readonly ask: (input: AskInput) => Effect.Effect<Answer, AgentError>;
}

export class Agent extends Context.Service<Agent, AgentService>()(
  '@kestack/ai-toolkit/Agent',
) {}
