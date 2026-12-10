import { Data, type Effect, type Stream } from 'effect';
import type {
  AgentError,
  Capabilities,
  Channel,
  Event as ContractEvent,
  ForkInput,
  Harness,
  NotLive,
  Request,
  RunInput,
  SendInput,
  Status,
} from '../contract/index.ts';
import type { Reply } from '../../projection/index.ts';

export interface Piece {
  readonly block: string;
  readonly channel: Channel;
  readonly agent: string | null;
  readonly text: string;
}

export type Step = Data.TaggedEnum<{
  Started: { readonly session: string };
  Queued: { readonly position: number };
  Record: {
    readonly record: unknown;
    readonly transient: boolean;
    readonly delta?: Piece;
    readonly whole: ReadonlyArray<Piece>;
  };
  Requested: { readonly request: Request };
  Steered: { readonly message: unknown };
  Ended: {
    readonly status: Status;
    readonly at?: string;
    readonly error?: string;
    readonly native: unknown;
  };
}>;

export const Step = Data.taggedEnum<Step>();

export type Event = ContractEvent;

export const Event = Data.taggedEnum<Event>();

export interface Adapter {
  readonly harness: Harness;
  readonly capabilities: Capabilities;
  readonly run: (input: RunInput) => Stream.Stream<Step, AgentError>;
  readonly send: (input: SendInput) => Stream.Stream<Step, AgentError>;
  readonly fork: (input: ForkInput) => Stream.Stream<Step, AgentError>;
  readonly respond: (
    session: string,
    request: Request,
    reply: Reply,
  ) => Effect.Effect<void, NotLive | AgentError>;
  readonly cancel: (session: string) => Effect.Effect<void, NotLive>;
}
