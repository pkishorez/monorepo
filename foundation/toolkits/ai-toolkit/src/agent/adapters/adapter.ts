import { Data, type Effect, type Scope, type Stream } from 'effect';
import type {
  Channel,
  Job,
  JobStatus,
  Outcome,
  Reply,
} from '../../projection/index.ts';
import type {
  AgentError,
  Capabilities,
  Failed,
  ForkInput,
  Harness,
  NoSession,
  SendInput,
  StartInput,
  Status,
} from '../contract/index.ts';

export interface Piece {
  readonly block: string;
  readonly channel: Channel;
  readonly agent: string | null;
  readonly text: string;
}

export type Step = Data.TaggedEnum<{
  Started: {
    readonly session: string;
    readonly joined?: true;
    readonly version?: string;
  };
  Queued: { readonly position: number };
  Record: {
    readonly record: unknown;
    readonly agent: string | null;
    readonly transient?: true;
    readonly delta?: Piece;
    readonly whole?: ReadonlyArray<Piece>;
    readonly settles?: string;
    readonly version?: string;
  };
  Requested: {
    readonly id: string;
    readonly agent: string | null;
    readonly native: unknown;
  };
  Steered: { readonly native: unknown };
  Ended: {
    readonly status: Outcome;
    readonly at?: string;
    readonly error?: string;
    readonly native?: unknown;
  };
}>;

export const Step = Data.taggedEnum<Step>();

export type Steps = Stream.Stream<Step, AgentError>;

export type OwnStep = Data.TaggedEnum<{
  Run: { readonly session: string; readonly run: Steps };
  Step: { readonly session: string; readonly step: Step };
  Job: {
    readonly session: string;
    readonly job: Job;
    readonly status: 'running' | JobStatus;
  };
  Gone: { readonly session: string; readonly error?: string };
}>;

export const OwnStep = Data.taggedEnum<OwnStep>();

export interface Adapter<H extends Harness = Harness> {
  readonly harness: H;
  readonly capabilities: Capabilities;
  readonly status: Effect.Effect<Status, Failed>;
  readonly start: (input: StartInput<H>, background: boolean) => Steps;
  readonly send: (input: SendInput<H>) => Steps;
  readonly fork: (input: ForkInput<H>) => Steps;
  readonly respond: (
    session: string,
    native: unknown,
    reply: Reply,
  ) => Effect.Effect<void, AgentError>;
  readonly cancel: (session: string) => Effect.Effect<void, NoSession | Failed>;
  readonly stopJob: (
    session: string,
    job: string,
  ) => Effect.Effect<void, AgentError>;
  readonly close: (session: string) => Effect.Effect<void, NoSession>;
  readonly listen: Effect.Effect<Stream.Stream<OwnStep>, never, Scope.Scope>;
}
