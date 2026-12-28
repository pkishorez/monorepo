import {
  Context,
  type Data,
  type Effect,
  type Scope,
  type Stream,
} from 'effect';
import type { CodexError, NotLive } from './errors.ts';
import type {
  ClientRequests,
  ConfigReadParams,
  ConfigReadResponse,
  GetAccountParams,
  GetAccountRateLimitsParams,
  GetAccountRateLimitsResponse,
  GetAccountResponse,
  GetAccountTokenUsageParams,
  GetAccountTokenUsageResponse,
  InitializeResponse,
  ListMcpServerStatusParams,
  ListMcpServerStatusResponse,
  ModelListParams,
  ModelListResponse,
  RequestId,
  ServerNotification,
  ServerRequest,
  ServerRequests,
  SkillsListParams,
  SkillsListResponse,
  ThreadForkParams,
  ThreadListParams,
  ThreadListResponse,
  ThreadReadParams,
  ThreadReadResponse,
  ThreadResumeParams,
  ThreadStartParams,
  TurnError,
  TurnStartParams,
} from './protocol.gen.ts';

export type Method = keyof ClientRequests;
export type Params<M extends Method> = ClientRequests[M]['params'];
export type Result<M extends Method> = ClientRequests[M]['result'];
export type Answer = ServerRequests[keyof ServerRequests]['result'];

export type TurnInput = Omit<TurnStartParams, 'threadId'>;
export type Mode = 'queue' | 'steer';

export interface RunInput {
  readonly thread?: ThreadStartParams;
  readonly turn: TurnInput;
}

export interface ForkInput {
  readonly session: string;
  readonly thread?: Omit<ThreadForkParams, 'threadId'>;
  readonly turn: TurnInput;
}

export interface SendInput {
  readonly session: string;
  readonly thread?: Omit<ThreadResumeParams, 'threadId'>;
  readonly turn: TurnInput;
  readonly mode?: Mode;
}

export type ItemCompleted = Extract<
  ServerNotification,
  { method: 'item/completed' }
>;

export type Out = Data.TaggedEnum<{
  Started: {
    readonly session: string;
    readonly joined?: true;
    readonly version?: string;
  };
  Queued: { readonly position: number };
  Record: { readonly record: ServerNotification };
  Requested: { readonly request: ServerRequest };
  Steered: { readonly message: ItemCompleted };
  Ended: {
    readonly status: 'completed' | 'cancelled' | 'failed';
    readonly at?: string;
    readonly result?: string;
    readonly error?: TurnError | CodexError;
  };
}>;

export interface Job {
  readonly id: string;
  readonly kind: 'command' | 'agent' | 'other';
  readonly title: string;
  readonly call?: string;
  readonly status: 'running' | 'completed' | 'failed' | 'stopped';
}

export type Own = Data.TaggedEnum<{
  Run: { readonly session: string; readonly run: Stream.Stream<Out> };
  Out: { readonly session: string; readonly out: Out };
  Job: { readonly session: string; readonly job: Job };
  Gone: { readonly session: string; readonly error?: string };
}>;

export interface Live {
  readonly session: string;
  readonly status: 'starting' | 'running' | 'ready';
  readonly queue: number;
  readonly requests: ReadonlyArray<ServerRequest>;
  readonly turnId?: string;
  readonly cwd: string;
  readonly model: string;
}

export interface CodexService {
  readonly harness: 'codex';
  readonly run: (input: RunInput) => Stream.Stream<Out, CodexError>;
  readonly fork: (input: ForkInput) => Stream.Stream<Out, CodexError>;
  readonly send: (input: SendInput) => Stream.Stream<Out, CodexError>;
  readonly respond: (
    session: string,
    requestId: RequestId,
    answer: Answer,
  ) => Effect.Effect<void, NotLive | CodexError>;
  readonly cancel: (session: string) => Effect.Effect<void, NotLive>;
  readonly stopJob: (
    session: string,
    job: string,
  ) => Effect.Effect<void, NotLive | CodexError>;
  readonly close: (session: string) => Effect.Effect<void, NotLive>;
  readonly listen: Effect.Effect<Stream.Stream<Own>, never, Scope.Scope>;
  readonly watch: (session: string) => Stream.Stream<Live>;
  readonly live: Effect.Effect<ReadonlyArray<Live>>;
  readonly request: <M extends Method>(
    session: string,
    method: M,
    params: Params<M>,
  ) => Effect.Effect<Result<M>, NotLive | CodexError>;
  readonly compact: (
    session: string,
  ) => Effect.Effect<void, NotLive | CodexError>;
  readonly models: (
    params?: ModelListParams,
  ) => Effect.Effect<ModelListResponse, CodexError>;
  readonly account: (
    params?: GetAccountParams,
  ) => Effect.Effect<GetAccountResponse, CodexError>;
  readonly rateLimits: (
    params?: GetAccountRateLimitsParams,
  ) => Effect.Effect<GetAccountRateLimitsResponse, CodexError>;
  readonly usage: (
    params?: GetAccountTokenUsageParams,
  ) => Effect.Effect<GetAccountTokenUsageResponse, CodexError>;
  readonly threads: (
    params?: ThreadListParams,
  ) => Effect.Effect<ThreadListResponse, CodexError>;
  readonly read: (
    params: ThreadReadParams,
  ) => Effect.Effect<ThreadReadResponse, CodexError>;
  readonly skills: (
    params?: SkillsListParams,
  ) => Effect.Effect<SkillsListResponse, CodexError>;
  readonly mcpStatus: (
    params?: ListMcpServerStatusParams,
  ) => Effect.Effect<ListMcpServerStatusResponse, CodexError>;
  readonly about: (
    cwd?: string,
  ) => Effect.Effect<InitializeResponse, CodexError>;
  readonly config: (
    params?: ConfigReadParams,
  ) => Effect.Effect<ConfigReadResponse, CodexError>;
}

export class Codex extends Context.Service<Codex, CodexService>()(
  '@kestack/ai-toolkit/Codex',
) {}
